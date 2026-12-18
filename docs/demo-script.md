# Demo Video Script

**Target:** 2:35 to 2:45 (the limit is 3:00) · **Status:** ready to rehearse. The demo pair was tested on the live site on 18 December.

Read real values from the screen while recording. Do not use numbers from this script.

| Time | On screen | Say |
| :--- | :--- | :--- |
| 0:00–0:25 | Comparison page: M. A. Chidambaram Stadium and Guru Nanak College Ground (Chennai) | "It's winter, and a campus cricket captain has to pick a ground. Air-quality readings come from stations at different distances, and some are hours old. Which ground is better supported by the evidence?" |
| 0:25–1:15 | Live website: dashboard, comparison, map | "Clear Air Window shows two separate things: the estimated PM2.5, and how much evidence is behind it. Confidence depends on distance, age, completeness and the type of station. It never depends on how polluted the air is. The map shows which stations we used and how far away they are." |
| 1:15–1:50 | Comparison page: under *Simulate Specific Station Stale / Offline*, click *Velachery Res. Area, Chennai - CPCB* | "Right now the air at both grounds is similar, so the app doesn't pick one. Now let's pretend Guru Nanak's nearest station is four hours behind. The stored data hasn't changed, but its confidence drops, and the app now prefers Chidambaram Stadium, which has better evidence." |
| 1:50–2:25 | AWS Console, Sydney region | "EventBridge starts a Lambda on a schedule. It collects station readings and forecasts and saves them in DynamoDB. A second Lambda behind API Gateway scores the grounds, and Amplify hosts the website." |
| 2:25–2:45 | Architecture diagram, tests, links | "The scoring rules are open and tested. Clear Air Window doesn't promise that the air is safe. It shows which choice has better evidence." |

## Before recording

- [ ] Open the comparison page for `chepauk-chennai` and `guru-nanak-chennai`, click *Velachery Res. Area, Chennai - CPCB*, and check that the result still changes. Do this within 30 minutes of recording, because new readings arrive every few minutes. If it no longer changes, try the other Chennai stations, or another pair of grounds.
- [ ] Do not use the two Delhi-NCR grounds for this step. On 18 December, Greater Noida was preferred whichever station was made stale.
- [ ] Keep the age offset on *Live (0m)* and click only the station's own button, which makes that station 4 hours older. Do not use the *Simulate Stale (+4 hrs)* button for this step: it ages every station on both grounds, so the recommendation may not change.
- [ ] Click only Velachery. Making all the Chennai stations stale changes the result in a different way.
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
