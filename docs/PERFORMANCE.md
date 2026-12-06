# V10 performance audit

The standalone HTML embeds performance.js and performance.css; the separate files are supplied for modular development. Preferences load in the head before the application UI. Auto selects Low for any of the requested hardware, memory, reduced-motion or save-data signals; otherwise Medium.

Changes: capped canvas DPR and frame cadence, adaptive filament counts, reduced-effects wireframe fallback, throttled header/world clocks, lazy asynchronous book images with explicit dimensions, and CSS helper classes for disabling effects and motion. The existing system font stack needs no web-font request. The shared workspace layer retains widgets and dock when changing spatial scenes. Book preview staging is transparent and follows the current theme.

Verification: extracted inline scripts pass Node syntax checks. No measured LCP, CLS, TBT or sustained FPS results are claimed. Run Lighthouse on localhost and compare profiles with the browser performance panel. Test canvas drag, widget persistence, theme changes, reading covers and microphone permissions on real desktop and mobile devices. Browser memory reporting is optional and may be unavailable. External book/news services remain dependent on network and browser policy. The cover artwork itself is not altered; only its UI backdrop is removed.
