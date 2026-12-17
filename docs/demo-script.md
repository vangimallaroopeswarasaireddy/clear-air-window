# Demo Video Script

**Target:** 2:35 to 2:45 (the limit is 3:00) · **Status:** draft, to be updated once the live app is ready.

Read real values from the screen while recording. Do not use numbers from this script.

| Time | On screen | Say |
| :--- | :--- | :--- |
| 0:00–0:25 | Two ground cards side by side | "It's winter, the smog is bad, and a campus cricket captain has to pick a ground. One has a station next door. The other has only a distant reading from hours ago, and it looks cleaner. Should they trust it?" |
| 0:25–1:15 | Live website: dashboard, comparison, map | "Clear Air Window shows two separate things: the estimated PM2.5, and how much evidence is behind it. Confidence depends on distance, age, completeness and the type of station. It never depends on how polluted the air is. The map shows which stations we used and how far away they are." |
| 1:15–1:50 | Turn on *Simulate Stale +4 hrs* | "Now let's make this station's reading four hours older. The air reading is the same, but the confidence drops and the app no longer recommends this ground. The stored data hasn't changed." |
| 1:50–2:25 | AWS Console, Sydney region | "EventBridge starts a Lambda on a schedule. It collects station readings and forecasts and saves them in DynamoDB. A second Lambda behind API Gateway scores the grounds, and Amplify hosts the website." |
| 2:25–2:45 | Architecture diagram, tests, links | "The scoring rules are open and tested. Clear Air Window doesn't promise that the air is safe. It shows which choice has better evidence." |

## Before recording

- [ ] Choose two real grounds where the +4 hour simulation visibly changes the result. Test this first: it works best when both grounds start with recent readings from nearby stations.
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
