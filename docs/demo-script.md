# Demo Video Script

**Target:** 2:35 to 2:45 (the limit is 3:00) · **Status:** ready to rehearse. The Delhi-NCR demo pair was tested on the live site on 19 December; the team still needs to agree to switch from Chennai.

Read real values from the screen while recording. Do not use numbers from this script.

| Time | On screen | Say |
| :--- | :--- | :--- |
| 0:00–0:25 | Comparison page: Arun Jaitley Stadium and Shaheed Vijay Singh Pathik Sports Complex (Delhi-NCR) | "It's winter in Delhi, and a campus cricket captain has to pick a ground. One ground looks cleaner. But how much should they trust that reading?" |
| 0:25–1:15 | Live website: dashboard, comparison, map | "Clear Air Window shows two separate things: the estimated PM2.5, and how much evidence is behind it. Confidence depends on distance, age, completeness and the type of station. It never depends on how polluted the air is. The map shows which stations we used and how far away they are." |
| 1:15–1:50 | Comparison page: under *Simulate Specific Station Stale / Offline*, click Pathik's four stations: *Knowledge Park - III*, *Knowledge Park - V*, *Sector-116, Noida* and *Sector 30, Faridabad*. Then click *+7 hrs (+420m · Expired Cap)* | "Right now the app prefers the Greater Noida ground: its air is cleaner and its stations are recent. Now let's pretend its stations stopped reporting seven hours ago. The stored data hasn't changed. Its PM2.5 still looks lower, but the app now has only a coarse model estimate for it, so it no longer recommends it and asks for caution instead." |
| 1:50–2:25 | AWS Console, Sydney region | "EventBridge starts a Lambda on a schedule. It collects station readings and forecasts and saves them in DynamoDB. A second Lambda behind API Gateway scores the grounds, and Amplify hosts the website." |
| 2:25–2:45 | Architecture diagram, tests, links | "The scoring rules are open and tested. Clear Air Window doesn't promise that the air is safe. It shows which choice has better evidence." |

## Before recording

- [ ] Open the comparison page for `arun-jaitley-delhi` and `pathik-greater-noida`, click Pathik's four stations, then *+7 hrs*, and check that the result changes. On 19 December it went from *More favourable* for Pathik (87/100) to *Caution*, with Pathik at 35/100 on a model value and the message "its data is much weaker".
- [ ] Check before you start that Pathik is the recommended ground. If it is not, the story above does not fit: try the pair again later or choose another pair.
- [ ] Click the four station buttons **before** *+7 hrs*. With stations selected, *+7 hrs* ages only those stations. Without them, it ages every station on both grounds and both drop to 35.
- [ ] Use *+7 hrs*, not the 4-hour default. At 4 hours Pathik sometimes still wins, depending on how old its readings already are. At 7 hours its stations always expire.
- [ ] Click *Reset Simulation* afterwards to show that the live result comes back.
- [ ] Chennai (Velachery) worked on 18 December but not on 19 December, because one stale station is no longer enough when a ground has four nearby stations. Do not use it.
- [ ] Readings show as *Aging*, because OpenAQ publishes them about 1 to 2 hours late. Do not call them live or real-time.
- [ ] Set the AWS Console to Sydney (`ap-southeast-2`).
- [ ] Hide the AWS account ID, secret keys and personal bookmarks.
- [ ] Check that the `SIMULATION ACTIVE` badge is visible.
- [ ] Keep the OpenAQ, Open-Meteo and OpenStreetMap credits visible.

## AWS Console clip (35–40 seconds)

1. EventBridge Scheduler: the schedule is enabled
2. Lambda: a recent successful run in CloudWatch Logs
3. DynamoDB: real observations with `observedAtUtc` and `ingestedAtUtc`
4. Amplify: the deployed website

## Before submitting

- [ ] The video is under 3:00 and is public or unlisted on YouTube
- [ ] The video link works in a signed-out browser
- [ ] The website and repository links work in a signed-out browser
- [ ] The writeup lists every AI tool the team used
