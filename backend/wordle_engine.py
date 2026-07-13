import random
import json

POKEMON_FILE = "pokemon_data.json"

def load_pokemon():

    with open(POKEMON_FILE) as file:
        return json.load(file)


def choose_daily_pokemon():

    pokemon = load_pokemon()

    chosen = random.choice(pokemon)

    return chosen["name"]


def check_guess(answer, guess):

    result = []

    answer = answer.lower()
    guess = guess.lower()


    for i,char in enumerate(guess):

        if char == answer[i]:
            result.append("green")

        elif char in answer:
            result.append("yellow")

        else:
            result.append("red")


    return result