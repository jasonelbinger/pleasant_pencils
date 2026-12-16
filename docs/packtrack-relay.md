# PackTrack on Render: TURN relay

PackTrack stays on its existing static hosting URL. The separate Node credential broker is deployed from relay-server/ with no database or student records. It issues short-lived Cloudflare TURN credentials, not student data. Browser-to-browser WebRTC encryption remains in place. Direct connections remain available. The broker's CORS allowlist is the exact PackTrack origin; a private access code of at least 20 characters is also required. Do not put the code or Cloudflare keys in Git, VITE variables, or pairing URLs.

1. Create a Cloudflare Realtime TURN key in the Cloudflare dashboard (school approval required). Put TURN_KEY_ID and TURN_KEY_API_TOKEN in the broker's Render Environment settings. Set RELAY_ACCESS_CODE to a randomly generated high-entropy private code (20+ characters); set APP_ORIGIN to https://packtrack-kbb2.onrender.com.
2. Set the static site VITE_TURN_ENDPOINT to the broker's HTTPS /api/turn URL. Rebuild the static site. Do not put provider secrets on the static site.
3. Open /relay-setup on both devices. Enter the private access code and save/test, then refresh both browsers. Retry kiosk pairing. The first request to a free Render service may take a minute. A successful credential test does not guarantee the school's network permits TURN; consult IT if it still fails.

Cloudflare usage is subject to provider pricing and quotas; monitor it. The access code is shared only with authorized classroom devices. Do not use a teacher PIN as the relay access code. The broker health endpoint reports whether environment configuration is present, not whether credentials are valid. Never share the relay access code with students.
