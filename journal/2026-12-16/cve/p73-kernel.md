# Kernel CVE ranges — 2026-12-16

Kernels: `5.10.134-013.15.kangaroo.al8.x86_64`

> Upstream NVD ranges. Vendor kernels backport fixes without a version bump:
> 'affected' on a vendor kernel = check the vendor advisory, not proof of exposure.
> Sandbox exposure (capdrop/seccomp/netns) is triaged in docs/cve-watchlist.md.

| CVE | CVSS | Published | Origin | 5.10.134-013.15.kangaroo.al8.x86_64 | Note |
|---|---|---|---|---|---|
| CVE-2022-0847 | 7.8 HIGH | 2022-03-10 | watchlist | not affected | A flaw was found in the way the "flags" member of the new pipe buffer  |
| CVE-2022-0185 | 8.4 HIGH | 2022-02-11 | watchlist | not affected | A heap-based buffer overflow flaw was found in the way the legacy_pars |
| CVE-2023-0386 | 7.8 HIGH | 2023-03-22 | watchlist | not affected | A flaw was found in the Linux kernel, where unauthorized access to the |
| CVE-2024-1086 | 7.8 HIGH | 2024-01-31 | watchlist | affected (upstream range) | A use-after-free vulnerability in the Linux kernel's netfilter: nf_tab |
| CVE-2021-22555 | 8.3 HIGH | 2021-07-07 | watchlist | not affected | A heap out-of-bounds write affecting Linux since v2.6.19-rc1 was disco |
| CVE-2026-98432 | 9.8 CRITICAL | 2026-10-15 | watchlist | affected (upstream range) | In the Linux kernel, the following vulnerability has been resolved:  i |
| CVE-2026-31431 | 7.8 HIGH | 2026-04-22 | watchlist | affected (upstream range) | In the Linux kernel, the following vulnerability has been resolved:  c |
| CVE-2025-39964 | 7.8 HIGH | 2025-10-13 | watchlist | affected (upstream range) | In the Linux kernel, the following vulnerability has been resolved:  c |
| CVE-2026-53266 | 8.8 HIGH | 2026-06-25 | watchlist | affected (upstream range) | In the Linux kernel, the following vulnerability has been resolved:  n |
| CVE-2025-39682 | 9.8 CRITICAL | 2025-09-05 | watchlist | not affected | In the Linux kernel, the following vulnerability has been resolved:  t |
| CVE-2026-68169 | 7.8 HIGH | 2026-08-10 | watchlist | not affected | In the Linux kernel, the following vulnerability has been resolved:  m |
| CVE-2026-68181 | 7.8 HIGH | 2026-08-10 | watchlist | not affected | In the Linux kernel, the following vulnerability has been resolved:  m |
| CVE-2026-68184 | 7.1 HIGH | 2026-08-10 | watchlist | affected (upstream range) | In the Linux kernel, the following vulnerability has been resolved:  c |
| CVE-2026-68190 | 7.1 HIGH | 2026-08-10 | watchlist | affected (upstream range) | In the Linux kernel, the following vulnerability has been resolved:  s |
| CVE-2026-114150 **NEW** | 5.9 MEDIUM | 2026-11-10 | discovered | not affected | Use of uninitialized resource in ASP.NET Core allows an unauthorized a |

Discovery (last 2 d modified, <= 120 d published): CRITICAL 0 NVD hits, HIGH 2 NVD hits -> 1 listed; control: kernel-cpe-119d 6348, kernel-cpe-any-severity 11, kernel-text 222, all-products 4018

Note: 222 kernel CVE(s) changed in this window are listed by text; those NVD has not analysed yet (no CPE/CVSS) are evaluated on the day NVD adds their CPE.
