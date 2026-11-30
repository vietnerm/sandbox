// Package minict — pack.go (issue #252).
//
// PackTree walks a rootfs directory and writes it as a tar stream.
// Exported from cmd/sandbox/template.go for reuse by the daemon's
// registry push handler. Refuses absolute symlinks (D70).

package minict

import (
	"archive/tar"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// PackTree walks rootfs and writes each file/dir/symlink to tw.
// Absolute symlinks are refused (D70). Setuid/setgid/sticky bits stripped.
func PackTree(rootfs string, tw *tar.Writer) error {
	base := rootfs
	return filepath.WalkDir(rootfs, func(p string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if p == base {
			return nil
		}
		rel, err := filepath.Rel(base, p)
		if err != nil {
			return err
		}
		rel = filepath.ToSlash(rel)
		info, err := d.Info()
		if err != nil {
			return err
		}
		mode := info.Mode()
		switch {
		case mode.IsDir():
			return tw.WriteHeader(&tar.Header{
				Name: rel + "/", Mode: 0o755, Typeflag: tar.TypeDir,
				ModTime: info.ModTime().UTC(),
			})
		case mode.IsRegular():
			hdr, err := tar.FileInfoHeader(info, "")
			if err != nil {
				return err
			}
			hdr.Name = rel
			hdr.Mode = int64(mode.Perm())
			if err := tw.WriteHeader(hdr); err != nil {
				return err
			}
			f, err := os.Open(p)
			if err != nil {
				return err
			}
			defer f.Close()
			_, err = io.Copy(tw, f)
			return err
		case mode&os.ModeSymlink != 0:
			target, err := os.Readlink(p)
			if err != nil {
				return err
			}
			if strings.HasPrefix(target, "/") {
				return fmt.Errorf("pack: absolute symlink %s -> %s (D70)", rel, target)
			}
			return tw.WriteHeader(&tar.Header{
				Name: rel, Linkname: target, Typeflag: tar.TypeSymlink,
				Mode: 0o777, ModTime: info.ModTime().UTC(),
			})
		default:
			return fmt.Errorf("pack: %s is a %v — not packable", rel, mode&os.ModeType)
		}
	})
}
