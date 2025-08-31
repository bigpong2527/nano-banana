const carouselContainer = document.getElementById('popular-cases-carousel');
const allCasesGrid = document.getElementById('all-cases-grid');
// Determine the correct main content container based on the page
const mainContent = document.querySelector('main.container');

let allCases = [];

/**
 * Fetches case data from cases.json.
 * @returns {Promise<Array>} A promise that resolves with an array of case objects.
 */
async function fetchCases() {
    try {
        const response = await fetch('cases.json');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        allCases = await response.json();
        return allCases;
    } catch (error) {
        console.error('Error fetching cases:', error);
        // Display a user-friendly error message on the page if on index.html
        if (mainContent && (window.location.pathname.endsWith('/') || window.location.pathname.endsWith('/index.html'))) {
            mainContent.innerHTML = `<p class="error-message">加载案例失败，请稍后再试。</p>`;
        }
        return [];
    }
}

/**
 * Renders the popular cases carousel.
 * @param {Array} cases - Array of case objects.
 */
function renderCarousel(cases) {
    if (!carouselContainer) return; // Only run if on index.html

    const featuredCases = cases.filter(c => c.is_featured);
    if (featuredCases.length === 0) {
        carouselContainer.innerHTML = '<p>暂无热门案例。</p>';
        return;
    }

    let carouselItemsHTML = '';
    let indicatorsHTML = '';

    featuredCases.forEach((caseItem, index) => {
        const isActive = index === 0 ? 'active' : '';
        carouselItemsHTML += `
            <div class="carousel-item ${isActive}" data-id="${caseItem.id}">
                <img src="${caseItem.image_url}" alt="${caseItem.name}" loading="lazy">
                <div class="carousel-caption">
                    <h3>${caseItem.name}</h3>
                    <p>${caseItem.description}</p>
                </div>
            </div>
        `;
        indicatorsHTML += `<span class="indicator ${isActive}" data-slide-to="${index}"></span>`;
    });

    carouselContainer.innerHTML = `
        <div class="carousel-inner">
            ${carouselItemsHTML}
        </div>
        <button class="carousel-control prev" aria-label="Previous slide">&#10094;</button>
        <button class="carousel-control next" aria-label="Next slide">&#10095;</button>
        <div class="carousel-indicators">
            ${indicatorsHTML}
        </div>
    `;

    // Carousel functionality
    const items = carouselContainer.querySelectorAll('.carousel-item');
    const indicators = carouselContainer.querySelectorAll('.indicator');
    const prevBtn = carouselContainer.querySelector('.carousel-control.prev');
    const nextBtn = carouselContainer.querySelector('.carousel-control.next');
    let currentSlide = 0;

    const showSlide = (index) => {
        items.forEach(item => item.classList.remove('active'));
        indicators.forEach(indicator => indicator.classList.remove('active'));

        let newIndex = index;
        if (newIndex >= items.length) newIndex = 0;
        if (newIndex < 0) newIndex = items.length - 1;

        items[newIndex].classList.add('active');
        indicators[newIndex].classList.add('active');
        currentSlide = newIndex;
    };

    prevBtn.addEventListener('click', () => showSlide(currentSlide - 1));
    nextBtn.addEventListener('click', () => showSlide(currentSlide + 1));
    indicators.forEach(indicator => {
        indicator.addEventListener('click', (e) => {
            showSlide(parseInt(e.target.dataset.slideTo));
        });
    });

    // Add click event for carousel items to navigate
    items.forEach(item => {
        item.addEventListener('click', () => {
            const caseId = item.dataset.id;
            if (caseId) {
                window.location.href = `generate.html?caseId=${caseId}`;
            }
        });
    });
}

/**
 * Renders the case card grid.
 * @param {Array} cases - Array of case objects.
 */
function renderCaseGrid(cases) {
    if (!allCasesGrid) return; // Only run if on index.html

    if (cases.length === 0) {
        allCasesGrid.innerHTML = '<p>暂无案例。</p>';
        return;
    }

    let cardsHTML = '';
    cases.forEach(caseItem => {
        const keywordsHTML = caseItem.keywords.map(kw => `<span>#${kw}</span>`).join('');
        cardsHTML += `
            <div class="case-card" data-id="${caseItem.id}">
                <img src="${caseItem.image_url}" alt="${caseItem.name}" loading="lazy">
                <div class="card-content">
                    <h3>${caseItem.name}</h3>
                    <div class="keywords">${keywordsHTML}</div>
                    <p class="description">${caseItem.description}</p>
                </div>
            </div>
        `;
    });
    allCasesGrid.innerHTML = cardsHTML;

    // Add click event for case cards to navigate
    allCasesGrid.querySelectorAll('.case-card').forEach(card => {
        card.addEventListener('click', () => {
            const caseId = card.dataset.id;
            if (caseId) {
                window.location.href = `generate.html?caseId=${caseId}`;
            }
        });
    });
}

/**
 * Initializes logic specific to the generate.html page.
 * Parses caseId from URL and pre-fills the prompt textarea.
 */
async function initializeGeneratePage() {
    const urlParams = new URLSearchParams(window.location.search);
    const caseId = urlParams.get('caseId');
    const promptInput = document.getElementById('prompt-input');
    const imageResultArea = document.getElementById('image-result-area');

    if (!promptInput) {
        console.warn('Prompt input not found on generate page.');
        return;
    }

    if (caseId) {
        const cases = await fetchCases(); // Fetch all cases
        const selectedCase = cases.find(c => c.id === parseInt(caseId));
        if (selectedCase) {
            promptInput.value = selectedCase.prompt;
        } else {
            console.warn(`Case with ID ${caseId} not found.`);
            // Display a message directly in the prompt area or a separate error spot
            if (imageResultArea) {
                imageResultArea.innerHTML = `<p class="error-message">案例ID ${caseId} 不存在，请自行输入提示词。</p>`;
            } else {
                 // Fallback if imageResultArea not available
                promptInput.value = '案例ID不存在，请自行输入提示词。';
            }
        }
    } else {
        // No caseId in URL, leave prompt with its default placeholder
        promptInput.placeholder = "输入您的提示词，例如：'A cute cat astronaut floating in space, realistic, detailed, 8k'";
    }
}

// Initialize on DOMContentLoaded
document.addEventListener('DOMContentLoaded', async () => {
    const path = window.location.pathname;

    if (path.endsWith('/') || path.endsWith('/index.html')) {
        // This is the index page
        const cases = await fetchCases();
        if (cases.length > 0) {
            renderCarousel(cases);
            renderCaseGrid(cases);
        }
    } else if (path.endsWith('/generate.html')) {
        // This is the generate page
        await initializeGeneratePage();
    }
    // No other page initialization needed for now
});