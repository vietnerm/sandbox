// Package minict — firecracker_run.go (GĐ4 mục 1, issue #246).
//
// runFirecracker is the GĐ4 backend entry point. When /dev/kvm is available,
// it creates a jail minict instance, builds a rootfs ext4 image, configures
// the Firecracker VMM via its API socket, and boots the microVM.
//
// Without /dev/kvm, returns ErrNoKVM (env-gated). The CI `kvm` job exercises
// the real boot path.

package minict

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/vietnerm/sandbox/minictd/contract"
	"github.com/vietnerm/sandbox/minictd/internal/firecracker"
)

// runFirecracker handles the "firecracker" backend Run path (GĐ4 mục 1).
// Flow: KVM check → rootfs ext4 → jail instance → API configure → boot.
func (s *Store) runFirecracker(ctx context.Context, spec contract.RunSpec, start time.Time) (string, error) {
	if !firecracker.KvmAvailable() {
		err := firecracker.ErrNoKVM
		s.eventLogErr("create", spec.Name, start, err)
		return "", err
	}

	name := spec.Name

	// Parse vCPU + memory from spec.
	vcpu := 1
	if spec.CPUs != "" {
		var f float64
		_, _ = fmt.Sscanf(spec.CPUs, "%f", &f)
		if f > 0 {
			vcpu = int(f)
			if vcpu < 1 {
				vcpu = 1
			}
		}
	}
	memMib := 256
	if spec.Memory != "" {
		if bytes, err := parseDockerSize(spec.Memory); err == nil && bytes > 0 {
			memMib = int(bytes / (1024 * 1024))
			if memMib < 64 {
				memMib = 64
			}
		}
	}

	// 1. Create per-VM state dir.
	vmDir := filepath.Join(s.Root, name)
	if err := os.MkdirAll(vmDir, 0o755); err != nil {
		s.eventLogErr("create", name, start, err)
		return "", fmt.Errorf("firecracker: state dir: %w", err)
	}

	// 2. Prepare rootfs ext4 image from the base rootfs.
	//    For the initial implementation, use the base rootfs directory.
	//    Image resolution (template:, backup:, oci:) is deferred.
	rootfsSrc := s.BaseRootfs
	if rootfsSrc == "" {
		err := fmt.Errorf("firecracker: --base-rootfs required for rootfs ext4 build")
		s.eventLogErr("create", name, start, err)
		_ = os.RemoveAll(vmDir)
		return "", err
	}
	rootfsExt4 := filepath.Join(vmDir, "rootfs.ext4")
	if err := firecracker.BuildRootfs(rootfsSrc, rootfsExt4, 128); err != nil {
		// BuildRootfs may fail if e2fsprogs not installed — env-gated.
		s.eventLogErr("create", name, start, err)
		_ = os.RemoveAll(vmDir)
		return "", err
	}

	// 3. Create the jail: a minict instance that runs firecracker.
	binDir := filepath.Join(filepath.Dir(s.MinictBin), "..", "tools", "bin")
	if abs, err := filepath.Abs(binDir); err == nil {
		binDir = abs
	}
	jailSpec := firecracker.NewJailSpec(name, vmDir, binDir)
	if err := jailSpec.PrepareStateDir(); err != nil {
		s.eventLogErr("create", name, start, err)
		_ = os.RemoveAll(vmDir)
		return "", err
	}

	// Copy rootfs.ext4 into the state dir (already there — vmDir IS the state dir).
	// The jail binds vmDir → /fc-state, so rootfs.ext4 is at /fc-state/rootfs.ext4.

	// 4. Start the jail minict instance (backend=minict — it's a container).
	jailRunSpec := jailSpec.RunSpec()
	jailID, err := s.Run(ctx, jailRunSpec)
	if err != nil {
		s.eventLogErr("create", name, start, err)
		_ = os.RemoveAll(vmDir)
		return "", fmt.Errorf("firecracker: jail instance: %w", err)
	}
	_ = jailID // jail instance name (fc-jail-<name>)

	// 5. Wait for the API socket to appear (firecracker creates it on boot).
	apiSock := jailSpec.APIHostPath()
	if err := waitForFile(apiSock, 5*time.Second); err != nil {
		s.eventLogErr("create", name, start, err)
		_ = s.Remove(ctx, jailSpec.Name())
		_ = os.RemoveAll(vmDir)
		return "", fmt.Errorf("firecracker: API socket not ready: %w", err)
	}

	// 6. Configure the VMM via the API socket.
	client := firecracker.NewClient(apiSock)
	vmlinuxPath := filepath.Join(binDir, "vmlinux")
	bootArgs := "console=ttyS0 reboot=k panic=1 pci=off"

	if err := client.BootSource(ctx, vmlinuxPath, bootArgs); err != nil {
		s.eventLogErr("create", name, start, err)
		_ = s.Remove(ctx, jailSpec.Name())
		_ = os.RemoveAll(vmDir)
		return "", err
	}
	if err := client.Drive(ctx, "rootfs", rootfsExt4, false); err != nil {
		s.eventLogErr("create", name, start, err)
		_ = s.Remove(ctx, jailSpec.Name())
		_ = os.RemoveAll(vmDir)
		return "", err
	}
	if err := client.MachineConfig(ctx, vcpu, memMib); err != nil {
		s.eventLogErr("create", name, start, err)
		_ = s.Remove(ctx, jailSpec.Name())
		_ = os.RemoveAll(vmDir)
		return "", err
	}
	// Vsock for guest agent (CID=3, port=52).
	if err := client.Vsock(ctx, "vsock0", 3, firecracker.AgentPort); err != nil {
		// Non-fatal: microVM can boot without guest agent.
		s.Log.Warn("firecracker: vsock config failed (non-fatal)", "name", name, "err", err.Error())
	}

	// 7. Boot the microVM.
	if err := client.StartInstance(ctx); err != nil {
		s.eventLogErr("create", name, start, err)
		_ = s.Remove(ctx, jailSpec.Name())
		_ = os.RemoveAll(vmDir)
		return "", err
	}

	// 8. Poll InstanceInfo until "Running" (timeout 10s).
	bootCtx, bootCancel := context.WithTimeout(ctx, 10*time.Second)
	defer bootCancel()
	for {
		info, err := client.InstanceInfo(bootCtx)
		if err != nil {
			// API might not be ready yet — retry.
		} else if info.State == "Running" {
			break
		}
		select {
		case <-bootCtx.Done():
			err := fmt.Errorf("firecracker: microVM did not reach Running state in 10s")
			s.eventLogErr("create", name, start, err)
			_ = s.Remove(ctx, jailSpec.Name())
			_ = os.RemoveAll(vmDir)
			return "", err
		case <-time.After(500 * time.Millisecond):
		}
	}

	// 9. Save state: the jail instance PID is the VM's host process.
	jailState, _ := s.loadState(jailSpec.Name())
	st := &InstanceState{
		Name:       name,
		State:      StateRunning,
		PID:        jailState.PID,
		StartTicks: jailState.StartTicks,
		ExecMode:   "firecracker",
		RootfsSrc:  rootfsExt4,
		Notes: []string{
			fmt.Sprintf("backend=firecracker vcpu=%d mem=%dMiB jail=%s", vcpu, memMib, jailSpec.Name()),
		},
	}
	if err := s.saveState(name, st); err != nil {
		s.eventLogErr("create", name, start, err)
		_ = s.Remove(ctx, jailSpec.Name())
		_ = os.RemoveAll(vmDir)
		return "", err
	}

	s.eventLog("create", name, "ok", start, "backend", "firecracker", "vcpu", vcpu, "mem_mib", memMib)
	return name, nil
}

// stopFirecracker sends CtrlAltDel via the API socket, then kills the jail.
func (s *Store) stopFirecracker(ctx context.Context, name string, timeoutSec int) error {
	vmDir := filepath.Join(s.Root, name)
	apiSock := filepath.Join(vmDir, "api.sock")

	// Try graceful shutdown via API.
	if client := firecracker.NewClient(apiSock); client != nil {
		_ = client.HaltInstance(ctx)
	}
	// Wait up to 5s for graceful shutdown.
	time.Sleep(2 * time.Second)

	// Kill the jail instance (force).
	jailName := "fc-jail-" + name
	_ = s.Remove(ctx, jailName)

	// Update state.
	st, err := s.loadState(name)
	if err == nil {
		st.State = StateStopped
		st.PID = 0
		_ = s.saveState(name, st)
	}
	return nil
}

// waitForFile polls for a file to exist, up to the timeout.
func waitForFile(path string, timeout time.Duration) error {
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		if _, err := os.Stat(path); err == nil {
			return nil
		}
		time.Sleep(100 * time.Millisecond)
	}
	return fmt.Errorf("timeout waiting for %s", path)
}
