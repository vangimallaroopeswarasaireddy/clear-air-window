"""Seed four real cricket venues. Dry run by default; apply requires explicit approval."""

from __future__ import annotations

import argparse
import json

from backend.adapters.dynamodb_repo import AWS_REGION, get_dynamodb_repository
from backend.api.deps import APIError
from backend.api.schemas import GroundCreateRequest

# Public venue coordinates, approximate ground centres. These are not station readings.
# https://en.wikipedia.org/wiki/M._A._Chidambaram_Stadium
# https://en.wikipedia.org/wiki/Guru_Nanak_College_Ground
# https://en.wikipedia.org/wiki/Arun_Jaitley_Cricket_Stadium
# https://en.wikipedia.org/wiki/Shaheed_Vijay_Singh_Pathik_Sports_Complex
GROUNDS = (
    GroundCreateRequest(
        groundId="chepauk-chennai",
        name="M. A. Chidambaram Stadium",
        city="Chennai",
        lat=13.06278,
        lon=80.27944,
        surface="turf",
    ),
    GroundCreateRequest(
        groundId="guru-nanak-chennai",
        name="Guru Nanak College Ground",
        city="Chennai",
        lat=12.992032,
        lon=80.2210677,
        surface="turf",
    ),
    GroundCreateRequest(
        groundId="arun-jaitley-delhi",
        name="Arun Jaitley Stadium",
        city="Delhi-NCR",
        lat=28.63778,
        lon=77.24306,
        surface="turf",
    ),
    GroundCreateRequest(
        groundId="pathik-greater-noida",
        name="Shaheed Vijay Singh Pathik Sports Complex",
        city="Delhi-NCR",
        lat=28.47047,
        lon=77.51994,
        surface="turf",
    ),
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--apply", action="store_true", help="Write only missing grounds to DynamoDB."
    )
    args = parser.parse_args()
    print(f"Region: {AWS_REGION}")
    if not args.apply:
        print("Dry run; no AWS calls or writes.")
        print(json.dumps([ground.model_dump() for ground in GROUNDS], indent=2))
        return
    repo = get_dynamodb_repository()
    for ground in GROUNDS:
        try:
            repo.create_ground(ground)
            print(f"Created: {ground.groundId}")
        except APIError as exc:
            if exc.code != "GROUND_ALREADY_EXISTS":
                raise
            print(f"Already exists; unchanged: {ground.groundId}")


if __name__ == "__main__":
    main()
