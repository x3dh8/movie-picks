# Movie Picks

Personal movie recommendations that learn from what you love and what you don't, with the streaming services you have shown first.

- Plain HTML/CSS/JS, no build step. Open `index.html` through any static server.
- Movie data and where-to-watch come from the TMDB API (your key is entered in the app and stored only in your browser).
- `engine.js` is the recommender: nearest-liked-movie similarity on genres, keywords, director, writers, cast and era (rare traits weigh more), plus TMDB's "also liked" lists, a rating prior, and penalties for anything close to movies you marked "Not for me".

Data from TMDB. Streaming availability from JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB.
