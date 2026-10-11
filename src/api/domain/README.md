# Website-only business rules

The website applies these rules in its own code, not in the API. The app must apply them too,
and this folder is the **only** place they live. Each rule names the backend item in
`docs/api-inventory.md` ("Missing for the app") that would let us delete it.

| File               | Rule                                                                                                                               | Remove when                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `hidden.ts`        | Hide Ashiana builder and projects everywhere                                                                                       | Backend #17: `hidden` flag filtered server-side     |
| `cities.ts`        | City slug aliases (gurgaon → gurugram, dwarka → delhi)                                                                             | Backend #18: aliases merged server-side             |
| `static-cities.ts` | Static city list                                                                                                                   | Backend #1: light cities endpoint                   |
| `price.ts`         | `projectPrice` is a crores string; "Price on Request"                                                                              | Backend #19: numeric price in rupees                |
| `status.ts`        | `projectStatusId` → status name and badge                                                                                          | Backend #11: status name on project detail          |
| `budget.ts`        | Budget buckets and their API values                                                                                                | — (product decision; kept in sync with the website) |
| `city-projects.ts` | City page locality filter on the device (locality names normalised; other filters re-applied locally while a locality is selected) | Backend #22: `locality` parameter on the listing    |
| `city-content.ts`  | Strip repeated "About {city}" / "Property in {city}" titles from city guides                                                       | Backend #23: clean the stored descriptions          |

Display data exactly as the API returns it. Do not "correct" suspicious values here;
data problems go to the client (docs/api-inventory.md → Questions for the client).
