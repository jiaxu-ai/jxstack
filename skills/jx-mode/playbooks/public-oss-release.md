# Playbook: Public Open-Source Release

Use for any change to public open-source repositories (modeling compilers, synthetic benchmarks, skills, or public websites).

1. **Pre-install public hygiene gate** (`principle-airgap-and-secrecy-by-default`): Run `jx-hygiene.mjs --mode public` BEFORE installing dependencies or building. Zero symlinks, zero secrets, zero local paths, zero private IPs, zero customer/internal names, zero unreviewed binary artifacts.
2. **Fictional / synthetic data only**: Verify all fixtures, benchmarks, drawings, and examples are 100% synthetic or fictional with clean open-source licensing and attribution.
3. **Anti-shortcut & honesty proof**:
   - Benchmarks/environments: Run anti-shortcut audits (`SA-0..SA-9`), isolation probes, and non-compensatory red-line checks.
   - Public sites/demos: Verify zero installer/private artifact leaks and verify claims match measured evidence (no fake verification checkmarks).
4. **Reproducible clean-room check**: Run the full CI test command on a clean tree with frozen lockfiles (or `--ignore-scripts` where required).
5. **Receipt**: Report `jx-hygiene --mode public` clean output, license/notice check, and full CI suite pass.
