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
const menuMore = document.getElementById('menu-more');
const lastPage = 100;
const batchSize = 4;
let nextPage = 2;

function waitForImage(image) {
  if (image.complete) {
    return Promise.resolve(image.naturalWidth > 0 ? image : null);
  }

  return new Promise((resolve) => {
    image.addEventListener('load', () => resolve(image), { once: true });
    image.addEventListener('error', () => resolve(null), { once: true });
  });
}

function loadPage(number) {
  const image = new Image();
  image.className = 'menu-page';
  image.alt = `الصفحة ${number} من المنيو`;
  image.decoding = 'async';
  image.src = `page${number}.png`;
  return waitForImage(image);
}

async function loadMorePages() {
  observer?.unobserve(menuMore);

  // Skip missing files while preserving the order of the existing pages.
  while (nextPage <= lastPage) {
    const requests = [];
    while (requests.length < batchSize && nextPage <= lastPage) {
      requests.push(loadPage(nextPage++));
    }

    const images = (await Promise.all(requests)).filter(Boolean);
    if (images.length > 0) {
      menuPages.append(...images);
      menuStatus.hidden = true;
      break;
    }
  }

  scheduleMorePages();
}

function scheduleMorePages() {
  if (nextPage > lastPage) {
    menuMore.remove();
    if (!menuPages.firstElementChild) {
      menuStatus.textContent = 'تعذّر تحميل المنيو. أعد تحميل الصفحة للمحاولة مرة أخرى.';
    }
  } else if (observer) {
    observer.observe(menuMore);
  } else {
    void loadMorePages();
  }
}

const observer = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        void loadMorePages();
      }
    }, { rootMargin: '400px' })
  : null;

waitForImage(firstPage).then((image) => {
  if (image) {
    menuStatus.hidden = true;
  } else {
    firstPage.remove();
  }
  scheduleMorePages();
});
