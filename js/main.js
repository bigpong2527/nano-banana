const carouselContainer = document.getElementById('popular-cases-carousel');
const allCasesGrid = document.getElementById('all-cases-grid');
const mainContent = document.querySelector('main.container');

let allCases = [];

const LOCAL_STORAGE_KEY = 'nanobanana_user_data';
const INITIAL_CREDITS = 10; // As per PRD (example 10 times)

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
 * Manages anonymous user credits using localStorage.
 * Initializes credits if not present, and provides methods to get/decrement.
 */
const userCreditManager = (() => {
    let userData = null;

    /**
     * Loads user data from localStorage or initializes it.
     */
    function loadUserData() {
        const storedData = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (storedData) {
            try {
                userData = JSON.parse(storedData);
                // Ensure credits is a number and has a default if somehow corrupted
                if (typeof userData.credits !== 'number' || isNaN(userData.credits)) {
                    userData.credits = INITIAL_CREDITS;
                }
            } catch (e) {
                console.error("Error parsing user data from localStorage, initializing new.", e);
                initializeUserData();
            }
        } else {
            initializeUserData();
        }
    }

    /**
     * Initializes user data with default credits and current timestamp.
     */
    function initializeUserData() {
        userData = {
            credits: INITIAL_CREDITS,
            last_visit: new Date().toISOString()
        };
        saveUserData();
    }

    /**
     * Saves current user data to localStorage.
     */
    function saveUserData() {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(userData));
    }

    // Initialize on script load
    loadUserData();

    return {
        /**
         * Get the number of remaining credits.
         * @returns {number} The current credit count.
         */
        getRemainingCredits: () => {
            return userData ? userData.credits : 0;
        },

        /**
         * Decrement credits by one and save.
         * @returns {boolean} True if credits were decremented, false if no credits left.
         */
        decrementCredits: () => {
            if (userData && userData.credits > 0) {
                userData.credits--;
                userData.last_visit = new Date().toISOString(); // Update last visit on action
                saveUserData();
                return true;
            }
            return false;
        },

        // For debugging/testing:
        resetCredits: () => {
            initializeUserData();
            console.log("Credits reset to", INITIAL_CREDITS);
        }
    };
})();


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
    const generateButton = document.getElementById('generate-button');

    if (!promptInput) {
        console.warn('Prompt input not found on generate page.');
        return;
    }

    // Function to update generate button text and disabled state based on credits
    const updateGenerateButtonCredits = () => {
        if (generateButton) {
            const credits = userCreditManager.getRemainingCredits();
            generateButton.textContent = `生成 (${credits} left)`;
            generateButton.disabled = credits <= 0;
            if (credits <= 0) {
                // Display a message when button is disabled due to no credits
                if (imageResultArea && !imageResultArea.querySelector('.error-message')) { // Avoid duplicating message
                    imageResultArea.innerHTML = `<p class="error-message">您的免费体验额度已用完。感谢您的试用！</p>`;
                }
            } else {
                // Clear the error message if credits become available (e.g., after a reset or in future features)
                const errorMessage = imageResultArea ? imageResultArea.querySelector('.error-message') : null;
                if (errorMessage && errorMessage.textContent.includes('体验额度已用完')) {
                    imageResultArea.innerHTML = `<p>您的生成图片将在这里显示</p>`; // Restore initial placeholder
                }
            }
        }
    };

    updateGenerateButtonCredits(); // Call on page load to set initial state

    if (caseId) {
        const cases = await fetchCases(); // Fetch all cases
        const selectedCase = cases.find(c => c.id === parseInt(caseId));
        if (selectedCase) {
            promptInput.value = selectedCase.prompt;
        } else {
            console.warn(`Case with ID ${caseId} not found.`);
            if (imageResultArea) {
                imageResultArea.innerHTML = `<p class="error-message">案例ID ${caseId} 不存在，请自行输入提示词。</p>`;
            } else {
                 promptInput.value = ''; // Clear prompt if case not found, user can type
                 promptInput.placeholder = '案例ID不存在，请自行输入提示词。';
            }
        }
    } else {
        // No caseId in URL, leave prompt with its default placeholder
        promptInput.placeholder = "输入您的提示词，例如：'A cute cat astronaut floating in space, realistic, detailed, 8k'";
    }

    // Placeholder for generate button click handler (will be implemented in next tasks)
    if (generateButton) {
        generateButton.addEventListener('click', () => {
            if (userCreditManager.getRemainingCredits() > 0) {
                console.log('Generating image with prompt:', promptInput.value);
                // Simulate generation and decrement
                userCreditManager.decrementCredits();
                updateGenerateButtonCredits(); // Update button after decrement
                console.log('Credits left:', userCreditManager.getRemainingCredits());
                // TODO: Actual API call and image display
            } else {
                console.log('No credits left!');
                // The updateGenerateButtonCredits() function already handles displaying the message.
            }
        });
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