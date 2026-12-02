const instagramLink = document.querySelector('.instagram-link');
const instagramTapInterval = 650;
let instagramTaps = 0;
let instagramTimer;
let openingQrPage = false;

instagramLink.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
    return;
  }

  event.preventDefault();
  if (openingQrPage) return;

  clearTimeout(instagramTimer);
  instagramTaps++;
  if (instagramTaps === 4) {
    openingQrPage = true;
    window.location.assign(new URL('./menu-qr.html', document.baseURI));
    return;
  }

  instagramTimer = setTimeout(() => {
    instagramTaps = 0;
    window.location.assign(instagramLink.href);
  }, instagramTapInterval);
});

window.addEventListener('pagehide', () => {
  clearTimeout(instagramTimer);
  instagramTaps = 0;
  openingQrPage = false;
});

const menuPages = document.getElementById('menu-pages');
const firstPage = document.getElementById('first-menu-page');
const menuStatus = document.getElementById('menu-status');
const slideshow = document.getElementById('menu-slideshow');
const idleDelay = 120000;
const pageInterval = 7000;
const lastPage = 100;
const batchSize = 4;
const menuImages = [];
let nextPage = 2;
let loadingPages = false;
let idleTimer;
let playback;

function waitForImage(image) {
  if (image.complete) {
    return Promise.resolve(image.naturalWidth > 0 ? image : null);
  }

  return new Promise((resolve) => {
    image.addEventListener('load', () => resolve(image), { once: true });
    image.addEventListener('error', () => resolve(null), { once: true });
  });
}

const firstImageReady = waitForImage(firstPage).then((image) => {
  if (image) {
    menuImages.push(image);
    menuStatus.hidden = true;
  } else {
    firstPage.remove();
  }
});

function loadPage(number) {
  const image = new Image();
  image.className = 'menu-page';
  image.alt = `الصفحة ${number} من المنيو`;
  image.decoding = 'async';
  image.fetchPriority = 'low';
  image.src = `page${number}.png`;
  return waitForImage(image);
}

async function preloadMorePages() {
  if (loadingPages || nextPage > lastPage) return;
  loadingPages = true;

  // Skip missing files while preserving the order of the existing pages.
  while (nextPage <= lastPage) {
    const requests = [];
    while (requests.length < batchSize && nextPage <= lastPage) {
      requests.push(loadPage(nextPage++));
    }

    await firstImageReady;
    let addedPage = false;
    for (const request of requests) {
      const image = await request;
      if (!image) continue;
      menuImages.push(image);
      menuPages.append(image);
      menuStatus.hidden = true;
      addedPage = true;
    }
    if (addedPage) break;
  }

  loadingPages = false;
  if (nextPage <= lastPage && slideshow.hidden &&
      menuPages.getBoundingClientRect().bottom < window.innerHeight) {
    void preloadMorePages();
  }
}

async function prepareFrame(index) {
  const image = menuImages[index].cloneNode();
  image.removeAttribute('id');
  image.removeAttribute('fetchpriority');
  if (typeof image.decode === 'function') {
    try {
      await image.decode();
    } catch {
      return null;
    }
  } else if (!(await waitForImage(image))) {
    return null;
  }

  const frame = document.createElement('div');
  frame.className = 'slideshow-frame';
  frame.dataset.pageIndex = index;
  frame.append(image);
  return frame;
}

function prepareUpcomingFrame(player) {
  const nextIndex = Number(player.track.lastElementChild.dataset.pageIndex);
  if (nextIndex >= menuImages.length - 2) void preloadMorePages();

  const followingIndex = (nextIndex + 1) % menuImages.length;
  if (player.upcomingIndex !== followingIndex) {
    player.upcomingIndex = followingIndex;
    player.upcomingFrame = prepareFrame(followingIndex);
  }
  return player.upcomingFrame;
}

async function advanceSlides(player) {
  const { track } = player;
  if (player.preparing || track.classList.contains('is-sliding')) return;

  // Keep the visible pages in place until the upcoming image can be painted.
  player.preparing = true;
  const tail = await prepareUpcomingFrame(player);
  if (playback !== player) return;
  player.preparing = false;
  player.upcomingIndex = undefined;
  if (!tail) return;

  track.append(tail);
  track.classList.add('is-sliding');
}

async function startSlideshow() {
  if (menuImages.length < 2) {
    if (loadingPages || nextPage <= lastPage) {
      void preloadMorePages();
      idleTimer = setTimeout(startSlideshow, pageInterval);
    }
    return;
  }

  const visibleIndex = menuImages.findIndex((image) =>
    image.getBoundingClientRect().bottom > window.innerHeight / 2
  );
  const firstIndex = visibleIndex < 0 ? menuImages.length - 1 : visibleIndex;
  if (firstIndex >= menuImages.length - 2) void preloadMorePages();
  const track = document.createElement('div');
  track.className = 'slideshow-track';
  const player = { track, preparing: false, timer: undefined };
  playback = player;
  const frames = await Promise.all([
    prepareFrame(firstIndex),
    prepareFrame((firstIndex + 1) % menuImages.length)
  ]);
  if (playback !== player) return;
  if (frames.some((frame) => !frame)) {
    playback = undefined;
    idleTimer = setTimeout(startSlideshow, pageInterval);
    return;
  }

  track.append(...frames);
  track.addEventListener('animationend', (event) => {
    if (playback !== player || event.target !== track) return;
    track.firstElementChild.remove();
    track.classList.remove('is-sliding');
    void prepareUpcomingFrame(player);
  });
  slideshow.replaceChildren(track);
  document.documentElement.classList.add('slideshow-active');
  slideshow.hidden = false;
  void prepareUpcomingFrame(player);
  player.timer = setInterval(() => void advanceSlides(player), pageInterval);
}

function restartIdleTimer() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(startSlideshow, idleDelay);
}

function returnToManual() {
  clearInterval(playback?.timer);
  playback = undefined;
  if (!slideshow.hidden) {
    const visibleFrame = Array.from(slideshow.querySelectorAll('.slideshow-frame')).find((frame) =>
      frame.getBoundingClientRect().bottom > window.innerHeight / 2
    ) ?? slideshow.querySelector('.slideshow-frame');
    const visibleIndex = Number(visibleFrame.dataset.pageIndex);
    slideshow.hidden = true;
    slideshow.replaceChildren();
    document.documentElement.classList.remove('slideshow-active');
    menuImages[visibleIndex].scrollIntoView({ block: 'start' });
  }
  restartIdleTimer();
}

async function startMenu() {
  const preload = preloadMorePages();
  await firstImageReady;
  if (menuImages.length === 0) {
    await preload;
    if (menuImages.length === 0) {
      menuStatus.textContent = 'تعذّر تحميل المنيو. أعد تحميل الصفحة للمحاولة مرة أخرى.';
      return;
    }
  }
  restartIdleTimer();

  for (const event of ['pointerdown', 'wheel', 'keydown']) {
    window.addEventListener(event, returnToManual, { passive: true });
  }
  window.addEventListener('scroll', () => {
    if (!slideshow.hidden) return;
    returnToManual();
    if (menuPages.getBoundingClientRect().bottom < window.innerHeight * 2) {
      void preloadMorePages();
    }
  }, { passive: true });
}

void startMenu();
