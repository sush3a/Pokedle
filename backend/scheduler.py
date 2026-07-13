import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.append(str(ROOT_DIR))


from jobs.nightly_update import update_daily_pokemon

from apscheduler.schedulers.blocking import BlockingScheduler


scheduler = BlockingScheduler()


# scheduler.add_job(
#     update_daily_pokemon,
#     "cron",
#     hour=0,
#     minute=0
# )

scheduler.add_job(
    update_daily_pokemon,
    "interval",
    seconds=5
)


print("Pokemon Wordle scheduler running...")


scheduler.start()