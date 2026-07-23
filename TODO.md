# Future Improvements

## Backend & Data
- [ ] Backend API layer — pull from Space Devs API into a local DB, serve data from there to reduce rate limit usage in production
- [ ] Switch API base from `lldev` (dev, unlimited) to `ll` (production, rate-limited) once the backend DB layer is in place
- [ ] Increase launch limit beyond 5 (pagination or load-more button)

## Features
- [ ] Filtering — filter by provider (SpaceX, NASA, etc.), launch status, date range
- [ ] Sorting — sort upcoming by date, name, provider
- [ ] Auto-refresh — periodically re-fetch upcoming launches so the list stays current
- [ ] Search — search launches by name or mission
- [ ] Calendar view of upcoming launches
- [ ] Share button on launch modal
- [ ] Notification/alerts for upcoming launches
