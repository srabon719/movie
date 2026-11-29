const form = document.querySelector('#search-form');
const queryInput = document.querySelector('#query');
const categorySelect = document.querySelector('#category');
const resultsDiv = document.querySelector('#results');
const prevBtn = document.querySelector('#prev-btn');
const nextBtn = document.querySelector('#next-btn');
const counter = document.querySelector('#counter');
const bgBackdrop = document.querySelector('#bg-backdrop');

const DEFAULT_IMG = 'https://placehold.co/210x295?text=Not%20Found';

let cards = [];
let currentIndex = 0;

function updateSlider() {
  for (let i = 0; i < cards.length; i++) {
    const offset = i - currentIndex;
    const absOffset = Math.abs(offset);
    const card = cards[i];

    if (absOffset > 3) {
      card.style.opacity = '0';
      card.style.pointerEvents = 'none';
      card.style.transform = `translate(-50%, -50%) translateX(${offset * 220}px) translateZ(-400px)`;
      card.style.zIndex = 0;
    } else {
      const translateX = offset * 250;
      const translateZ = -absOffset * 160;
      const rotateY = offset * -30;
      const scale = offset === 0 ? 1 : 0.85;

      card.style.opacity = offset === 0 ? '1' : String(Math.max(0.35, 1 - absOffset * 0.25));
      card.style.pointerEvents = 'auto';
      card.style.zIndex = 10 - absOffset;
      card.style.transform =
        `translate(-50%, -50%) translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`;
    }
  }

  if (cards.length > 0) {
    counter.textContent = `${currentIndex + 1} / ${cards.length}`;
    const activeBg = cards[currentIndex].dataset.bg;
    if (activeBg) {
      bgBackdrop.style.backgroundImage = `url("${activeBg}")`;
    }
  } else {
    counter.textContent = '';
    bgBackdrop.style.backgroundImage = 'none';
  }
}

function slideNext() {
  if (currentIndex < cards.length - 1) {
    currentIndex++;
    updateSlider();
  }
}

function slidePrev() {
  if (currentIndex > 0) {
    currentIndex--;
    updateSlider();
  }
}

nextBtn.addEventListener('click', slideNext);
prevBtn.addEventListener('click', slidePrev);

document.addEventListener('keydown', (event) => {
  if (cards.length === 0) return;
  if (event.key === 'ArrowRight') slideNext();
  if (event.key === 'ArrowLeft') slidePrev();
});

// 1. TV Series (TVMaze API)
async function fetchSeries(query) {
  const response = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
  if (!response.ok) throw new Error('TVMaze failed');
  const data = await response.json();
  console.log('TVMaze:', data);

  return data.map((item) => ({
    type: 'series',
    label: 'TV Series',
    title: item.show.name,
    image: item.show.image ? item.show.image.medium : DEFAULT_IMG,
    bgImage: item.show.image ? (item.show.image.original || item.show.image.medium) : '',
    url: item.show.url,
    summary: item.show.summary || '<p>No summary available.</p>'
  }));
}

// 2. Movies (iTunes Search API - No key needed)
async function fetchMovies(query) {
  const response = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=movie&limit=12`
  );
  if (!response.ok) throw new Error('Movies API failed');
  const data = await response.json();
  console.log('Movies:', data.results);

  return data.results.map((movie) => {
    const poster = movie.artworkUrl100
      ? movie.artworkUrl100.replace('100x100bb', '600x600bb')
      : DEFAULT_IMG;
    const bg = movie.artworkUrl100
      ? movie.artworkUrl100.replace('100x100bb', '1200x1200bb')
      : '';
    const year = movie.releaseDate ? movie.releaseDate.slice(0, 4) : '';
    const desc = movie.longDescription || movie.shortDescription || 'No summary available.';

    return {
      type: 'movie',
      label: `Movie${year ? ' • ' + year : ''}`,
      title: movie.trackName,
      image: poster,
      bgImage: bg,
      url: movie.trackViewUrl,
      summary: `<p>${desc}</p>`
    };
  });
}

// 3. Video Games (CheapShark API - No key needed)
async function fetchGames(query) {
  const response = await fetch(
    `https://www.cheapshark.com/api/1.0/games?title=${encodeURIComponent(query)}&limit=12`
  );
  if (!response.ok) throw new Error('Games API failed');
  const data = await response.json();
  console.log('Games:', data);

  return data.map((game) => {
    const highRes = game.steamAppID
      ? `https://cdn.akamai.steamstatic.com/steam/apps/${game.steamAppID}/header.jpg`
      : game.thumb;

    return {
      type: 'game',
      label: 'Video Game',
      title: game.external,
      image: highRes || DEFAULT_IMG,
      fallbackImage: game.thumb || DEFAULT_IMG,
      bgImage: highRes || game.thumb || '',
      url: game.steamAppID
        ? `https://store.steampowered.com/app/${game.steamAppID}`
        : `https://www.cheapshark.com/redirect?dealID=${game.cheapestDealID}`,
      summary: `<p>Cheapest price: $${game.cheapest}</p>`
    };
  });
}

async function handleSearch(event) {
  event.preventDefault();
  const query = queryInput.value.trim();
  const category = categorySelect.value;
  if (!query) return;

  counter.textContent = 'Searching...';
  resultsDiv.innerHTML = '';
  cards = [];
  currentIndex = 0;

  const tasks = [];
  if (category === 'all' || category === 'movies') tasks.push(fetchMovies(query));
  if (category === 'all' || category === 'series') tasks.push(fetchSeries(query));
  if (category === 'all' || category === 'games') tasks.push(fetchGames(query));

  const settled = await Promise.allSettled(tasks);
  const items = [];

  for (const result of settled) {
    if (result.status === 'fulfilled') {
      items.push(...result.value);
    }
  }

  if (items.length === 0) {
    prevBtn.style.display = 'none';
    nextBtn.style.display = 'none';
    counter.textContent = 'No results found.';
    bgBackdrop.style.backgroundImage = 'none';
    return;
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const article = document.createElement('article');
    article.dataset.bg = item.bgImage;

    const badge = document.createElement('span');
    badge.className = `badge badge-${item.type}`;
    badge.textContent = item.label;

    const h2 = document.createElement('h2');
    h2.textContent = item.title;

    const img = document.createElement('img');
    img.setAttribute('src', item.image);
    img.setAttribute('alt', item.title);
    if (item.fallbackImage) {
      img.onerror = () => {
        img.src = item.fallbackImage;
        article.dataset.bg = item.fallbackImage;
      };
    }

    const link = document.createElement('a');
    link.setAttribute('href', item.url);
    link.setAttribute('target', '_blank');
    link.textContent = 'View Details';
    link.addEventListener('click', (e) => e.stopPropagation());

    const summaryDiv = document.createElement('div');
    summaryDiv.innerHTML = item.summary;

    article.appendChild(badge);
    article.appendChild(h2);
    article.appendChild(img);
    article.appendChild(link);
    article.appendChild(summaryDiv);

    article.addEventListener('click', () => {
      currentIndex = i;
      updateSlider();
    });

    resultsDiv.appendChild(article);
    cards.push(article);
  }

  prevBtn.style.display = 'block';
  nextBtn.style.display = 'block';
  updateSlider();
}

form.addEventListener('submit', handleSearch);