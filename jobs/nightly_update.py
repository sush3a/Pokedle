from pathlib import Path
import json
import random
from datetime import date


BASE_DIR = Path(__file__).resolve().parent.parent

POKEMON_FILE = BASE_DIR / "backend" / "pokemon_data.json"
DAILY_FILE = BASE_DIR / "backend" / "daily_wordle.json"


def update_daily_pokemon():

    with open(POKEMON_FILE, "r") as f:
        pokemon = json.load(f)


    choice = random.choice(pokemon)


    with open(DAILY_FILE, "w") as f:
        json.dump(
            {
                "pokemon": choice["name"],
                "date": str(date.today())
            },
            f,
            indent=4
        )


    print(
        "Today's Pokémon:",
        choice["name"]
    )
    # print(
    # "Daily Pokémon updated successfully"
    # )


if __name__ == "__main__":
    update_daily_pokemon()