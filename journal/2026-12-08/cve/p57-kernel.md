# Kernel CVE ranges — 2026-12-08

Kernels: `5.10.134-013.15.kangaroo.al8.x86_64`, `6.1` (line), `6.6` (line), `6.12` (line)

> Upstream NVD ranges. Vendor kernels backport fixes without a version bump:
> 'affected' on a vendor kernel = check the vendor advisory, not proof of exposure.
> Sandbox exposure (capdrop/seccomp/netns) is triaged in docs/cve-watchlist.md.

| CVE | CVSS | Published | Origin | 5.10.134-013.15.kangaroo.al8.x86_64 | 6.1 | 6.6 | 6.12 | Note |
|---|---|---|---|---|---|---|---|---|
| CVE-2026-68169 **NEW** | 7.8 HIGH | 2026-08-10 | discovered | not affected | fixed in 6.1.184 | fixed in 6.6.151 | fixed in 6.12.103 | In the Linux kernel, the following vulnerability has been resolved:  m |
| CVE-2026-68181 **NEW** | 7.8 HIGH | 2026-08-10 | discovered | not affected | fixed in 6.1.184 | fixed in 6.6.148 | fixed in 6.12.101 | In the Linux kernel, the following vulnerability has been resolved:  m |
| CVE-2026-68184 **NEW** | 7.1 HIGH | 2026-08-10 | discovered | affected (upstream range) | fixed in 6.1.183 | fixed in 6.6.148 | fixed in 6.12.101 | In the Linux kernel, the following vulnerability has been resolved:  c |
| CVE-2026-68190 **NEW** | 7.1 HIGH | 2026-08-10 | discovered | affected (upstream range) | fixed in 6.1.183 | fixed in 6.6.148 | fixed in 6.12.101 | In the Linux kernel, the following vulnerability has been resolved:  s |

Discovery (last 1 d modified, <= 120 d published): CRITICAL 0 NVD hits, HIGH 4 NVD hits -> 4 listed; control: kernel-cpe-119d 6535, kernel-cpe-any-severity 36, kernel-text 107, all-products 1737

Note: 107 kernel CVE(s) changed in this window are listed by text; those NVD has not analysed yet (no CPE/CVSS) are evaluated on the day NVD adds their CPE.
