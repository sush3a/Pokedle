from flask import Flask, jsonify
from flask_cors import CORS
import json

app = Flask(__name__)

CORS(app)


@app.route("/api/daily")
def daily():

    with open("backend/daily_wordle.json") as f:
        data = json.load(f)

    return jsonify({
        "date": data["date"],
        "length": len(data["pokemon"]),
        "max_attempts": 6
    })


@app.route("/api/reveal")
def reveal():

    with open("backend/daily_wordle.json") as f:
        data = json.load(f)

    return jsonify({
        "name": data["pokemon"]
    })


if __name__ == "__main__":
    app.run(debug=True)