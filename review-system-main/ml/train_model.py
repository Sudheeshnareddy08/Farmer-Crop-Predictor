import pandas as pd
import numpy as np
import pickle
import re
import os

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score

# English stopwords list (no NLTK download needed)
STOP_WORDS = set([
    'i','me','my','myself','we','our','ours','ourselves','you','your','yours',
    'yourself','he','him','his','himself','she','her','hers','herself','it',
    'its','itself','they','them','their','theirs','themselves','what','which',
    'who','whom','this','that','these','those','am','is','are','was','were',
    'be','been','being','have','has','had','having','do','does','did','doing',
    'a','an','the','and','but','if','or','because','as','until','while','of',
    'at','by','for','with','about','against','between','into','through',
    'during','before','after','above','below','to','from','up','down','in',
    'out','on','off','over','under','again','further','then','once','here',
    'there','when','where','why','how','all','both','each','few','more','most',
    'other','some','such','no','nor','not','only','own','same','so','than',
    'too','very','s','t','can','will','just','don','should','now','d','ll',
    'm','o','re','ve','y','ain','aren','couldn','didn','doesn','hadn','hasn',
    'haven','isn','ma','mightn','mustn','needn','shan','shouldn','wasn','weren',
    'won','wouldn'
])

def simple_stem(word):
    """Simple rule-based stemming."""
    suffixes = ['ing', 'tion', 'ness', 'ment', 'ful', 'less', 'ly', 'ed', 'er', 'est', 'ize', 'ise']
    for suffix in suffixes:
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            return word[:-len(suffix)]
    return word

def preprocess_text(text):
    """Clean and preprocess review text."""
    # Remove quotes and lowercase
    text = str(text).lower().strip('"').strip("'")
    # Remove special characters
    text = re.sub(r'[^a-zA-Z\s]', '', text)
    # Tokenize (simple split)
    tokens = text.split()
    # Remove stopwords and stem
    tokens = [simple_stem(t) for t in tokens if t not in STOP_WORDS and len(t) > 2]
    return ' '.join(tokens)

def train_model():
    """Train the sentiment classification model."""
    print("Loading dataset...")
    script_dir = os.path.dirname(os.path.abspath(__file__))
    df = pd.read_csv(os.path.join(script_dir, 'reviews_dataset.csv'))

    print(f"Dataset loaded: {len(df)} records")
    print(df['sentiment'].value_counts())

    print("Preprocessing text...")
    df['processed_text'] = df['review_text'].apply(preprocess_text)

    # Features and labels
    X = df['processed_text']
    y = df['sentiment']

    # Split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # TF-IDF Vectorizer
    print("Vectorizing text...")
    vectorizer = TfidfVectorizer(
        max_features=5000,
        ngram_range=(1, 2),
        min_df=1
    )
    X_train_vec = vectorizer.fit_transform(X_train)
    X_test_vec = vectorizer.transform(X_test)

    # Train model
    print("Training Logistic Regression model...")
    model = LogisticRegression(max_iter=1000, C=1.0, random_state=42)
    model.fit(X_train_vec, y_train)

    # Evaluate
    y_pred = model.predict(X_test_vec)
    print(f"\nAccuracy: {accuracy_score(y_test, y_pred):.4f}")
    print("\nClassification Report:")
    print(classification_report(y_test, y_pred))

    # Save model and vectorizer
    model_path = os.path.join(script_dir, 'model.pkl')
    vectorizer_path = os.path.join(script_dir, 'vectorizer.pkl')

    with open(model_path, 'wb') as f:
        pickle.dump(model, f)
    with open(vectorizer_path, 'wb') as f:
        pickle.dump(vectorizer, f)

    print(f"\nModel saved to: {model_path}")
    print(f"Vectorizer saved to: {vectorizer_path}")
    return model, vectorizer

def predict_sentiment(review_text, model=None, vectorizer=None):
    """Predict sentiment for a given review text."""
    script_dir = os.path.dirname(os.path.abspath(__file__))
    if model is None:
        with open(os.path.join(script_dir, 'model.pkl'), 'rb') as f:
            model = pickle.load(f)
    if vectorizer is None:
        with open(os.path.join(script_dir, 'vectorizer.pkl'), 'rb') as f:
            vectorizer = pickle.load(f)

    processed = preprocess_text(review_text)
    vec = vectorizer.transform([processed])
    prediction = model.predict(vec)[0]
    proba = model.predict_proba(vec)[0]
    confidence = float(max(proba))
    return prediction, confidence

if __name__ == '__main__':
    model, vectorizer = train_model()

    # Test predictions
    test_reviews = [
        "This product is absolutely fantastic",
        "Terrible quality, very disappointed",
        "Average product, nothing special",
        "Best purchase I've made this year"
    ]

    print("\nTest Predictions:")
    for review in test_reviews:
        sentiment, confidence = predict_sentiment(review, model, vectorizer)
        print(f"  '{review}' → {sentiment} ({confidence:.2%})")
