
from flask import Flask, request, jsonify
from classifier import classify_complaint
from priority_predictor import predict_priority

app = Flask(__name__)


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "AI service is running"
    })


@app.route("/classify", methods=["POST"])
def classify():
    data = request.get_json(silent=True) or {}

    title = data.get("title", "")
    description = data.get("description", "")

    if not isinstance(title, str) or not isinstance(description, str):
        return jsonify({
            "message": "Title and description must be text."
        }), 400

    if not title.strip() or not description.strip():
        return jsonify({
            "message": "Title and description are required."
        }), 400

    category_result = classify_complaint(title, description)
    priority_result = predict_priority(title, description)

    result = {
        **category_result,
        **priority_result
    }

    return jsonify(result)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, debug=False)
