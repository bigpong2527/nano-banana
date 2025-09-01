import { editImage } from './api.js'; // Import the API utility function

const carouselContainer = document.getElementById('popular-cases-carousel');
const allCasesGrid = document.getElementById('all-cases-grid');
const mainContent = document.querySelector('main.container');

let allCases = [];
let generatedImageBase64 = null; // To store the last generated image for download
let currentCaseImageUrl = null; // To store the image URL of the currently selected case

const LOCAL_STORAGE_KEY = 'nanobanana_user_data';
const INITIAL_CREDITS = 10; // As per PRD (example 10 times)

// Client-side API key obfuscation. This is NOT truly secure but makes it
// less obvious to casual inspection, as per PRD for V1.0 client-only.
// Storing a base64 encoded version of your API Key.
const OBFUSCATED_API_KEY_ENCODED = 'c2stWElHU3k0Vm05MHZvTUJTakc1WmZmMUtUZERnVFd1TzNidkFGTTloY28wMU1GV1lK';

/**
 * Decodes the obfuscated API key.
 * IMPORTANT: This is client-side obfuscation and is NOT a security measure.
 * A motivated attacker can easily reverse this. For true security, consider a backend proxy.
 * @returns {string} The decoded API key.
 */
function getDecodedApiKey() {
    try {
        return atob(OBFUSCATED_API_KEY_ENCODED);
    } catch (e) {
        console.error("Failed to decode API key:", e);
        return ''; // Return empty string if decoding fails
    }
}

/**
 * Displays a temporary toast/snackbar message.
 * @param {string} message - The message to display.
 * @param {number} duration - How long the toast should be visible in milliseconds (default: 3000).
 */
function showToast(message, duration = 3000) {
    const toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
        console.warn('Toast container not found. Cannot display toast:', message);
        return;
    }

    const toast = document.createElement('div');
    toast.classList.add('toast');
    toast.textContent = message;

    toastContainer.appendChild(toast);

    // Force reflow to enable transition
    void toast.offsetWidth;

    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
        toast.addEventListener('transitionend', () => toast.remove());
    }, duration);
}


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
    let autoRotateInterval;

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

    const startAutoRotate = () => {
        clearInterval(autoRotateInterval); // Clear any existing interval
        autoRotateInterval = setInterval(() => {
            showSlide(currentSlide + 1);
        }, 5000); // Rotate every 5 seconds
    };

    const resetAutoRotate = () => {
        clearInterval(autoRotateInterval);
        startAutoRotate();
    };

    prevBtn.addEventListener('click', () => {
        showSlide(currentSlide - 1);
        resetAutoRotate();
    });
    nextBtn.addEventListener('click', () => {
        showSlide(currentSlide + 1);
        resetAutoRotate();
    });
    indicators.forEach(indicator => {
        indicator.addEventListener('click', (e) => {
            showSlide(parseInt(e.target.dataset.slideTo));
            resetAutoRotate();
        });
    });

    // Add click event for carousel items to navigate AND track GA4 event
    items.forEach(item => {
        item.addEventListener('click', () => {
            const caseId = item.dataset.id;
            if (caseId) {
                if (typeof gtag === 'function') {
                    gtag('event', 'case_card_click', {
                        'case_id': caseId,
                        'event_category': 'Engagement',
                        'event_label': `Carousel Click: Case ${caseId}`
                    });
                }
                window.location.href = `generate.html?caseId=${caseId}`;
            }
        });
    });

    startAutoRotate(); // Start auto-rotation when carousel is rendered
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

    // Add click event for case cards to navigate AND track GA4 event
    allCasesGrid.querySelectorAll('.case-card').forEach(card => {
        card.addEventListener('click', () => {
            const caseId = card.dataset.id;
            if (caseId) {
                if (typeof gtag === 'function') {
                    gtag('event', 'case_card_click', {
                        'case_id': caseId,
                        'event_category': 'Engagement',
                        'event_label': `Grid Click: Case ${caseId}`
                    });
                }
                window.location.href = `generate.html?caseId=${caseId}`;
            }
        });
    });
}

// Function to create a dummy transparent 1x1 GIF file
// Used as input for the editImage API when no specific image is provided for a case.
function createDummyImageFile() {
    const base64Gif = 'R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='; // A transparent 1x1 GIF
    const byteCharacters = atob(base64Gif);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'image/gif' });
    return new File([blob], 'dummy_input.gif', { type: 'image/gif' });
}

/**
 * Initiates download of a base64 encoded image.
 * @param {string} base64Data - The base64 encoded image string (without the data:image/png;base64, prefix).
 * @param {string} filename - The desired filename for the downloaded image.
 */
function downloadBase64Image(base64Data, filename = 'nanobanana_generated_image.png') {
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${base64Data}`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
    const downloadButton = document.getElementById('download-button');
    const regenerateButton = document.getElementById('regenerate-button');
    const resultActions = document.querySelector('.result-actions');

    if (!promptInput || !generateButton || !imageResultArea || !downloadButton || !regenerateButton || !resultActions) {
        console.warn('Missing one or more required elements on generate page. Page may not function correctly.');
        // Optionally display a critical error on the page itself.
        if (mainContent) {
            mainContent.innerHTML = `<p class="error-message">页面初始化失败，请联系管理员。</p>`;
        }
        return;
    }

    // Function to update generate button text and disabled state based on credits
    const updateGenerateButtonCredits = () => {
        const credits = userCreditManager.getRemainingCredits();
        generateButton.textContent = `生成 (${credits} left)`;
        generateButton.disabled = credits <= 0;
        if (credits <= 0) {
            // Instead of putting a persistent message in imageResultArea, show a toast
            showToast('您的免费体验额度已用完。感谢您的试用！');
            resultActions.style.display = 'none'; // Hide result actions if no credits
            downloadButton.disabled = true; // Ensure download is disabled if no credits
            regenerateButton.disabled = true; // Ensure regenerate is disabled if no credits

            // Ensure to remove any prior credit exhausted error message from imageResultArea if present
            const existingCreditExhaustedMsg = imageResultArea.querySelector('.error-message.credits-exhausted');
            if(existingCreditExhaustedMsg) {
                existingCreditExhaustedMsg.remove();
            }

        } else {
            // If credits are available, ensure to remove any prior credit exhausted error message from imageResultArea
            const existingCreditExhaustedMsg = imageResultArea.querySelector('.error-message.credits-exhausted');
            if (existingCreditExhaustedMsg) {
                // If there's an active image, don't clear it. Otherwise, restore placeholder.
                if (!imageResultArea.querySelector('img')) {
                    imageResultArea.innerHTML = `<p>您的生成图片将在这里显示</p>`;
                } else {
                    existingCreditExhaustedMsg.remove(); // Just remove the text if image is present
                }
            }
        }
    };

    updateGenerateButtonCredits(); // Call on page load to set initial state
    resultActions.style.display = 'none'; // Ensure result actions are hidden initially

    if (caseId) {
        const cases = await fetchCases(); // Fetch all cases
        const selectedCase = cases.find(c => c.id === parseInt(caseId));
        if (selectedCase) {
            promptInput.value = selectedCase.prompt;
            currentCaseImageUrl = selectedCase.image_url; // Store the image URL
        } else {
            console.warn(`Case with ID ${caseId} not found.`);
            if (!imageResultArea.querySelector('.error-message.credits-exhausted')) { // Only show if not already showing credit exhausted message
                imageResultArea.innerHTML = `<p class="error-message">案例ID ${caseId} 不存在，请自行输入提示词。</p>`;
            }
            promptInput.value = '';
            promptInput.placeholder = '案例ID不存在，请自行输入提示词。';
            currentCaseImageUrl = null; // No valid case, so no image URL
        }
    } else {
        promptInput.placeholder = "输入您的提示词，例如：'A cute cat astronaut floating in space, realistic, detailed, 8k'";
        currentCaseImageUrl = null; // No caseId, so no specific image URL
    }

    // Generate button click handler
    generateButton.addEventListener('click', async () => {
        const prompt = promptInput.value.trim();
        if (!prompt) {
            showToast('提示词不能为空！'); // Use toast for prompt validation
            return;
        }

        if (userCreditManager.getRemainingCredits() <= 0) {
            updateGenerateButtonCredits(); // Re-render message via toast if needed
            return;
        }

        // GA4 event: generation_start
        if (typeof gtag === 'function') {
            gtag('event', 'generation_start', {
                'prompt_length': prompt.length,
                'has_case_image': !!currentCaseImageUrl,
                'event_category': 'Generation',
                'event_label': 'Generate Button Click'
            });
        }

        generateButton.disabled = true;
        generateButton.textContent = '生成中...';
        promptInput.disabled = true;
        downloadButton.disabled = true;
        regenerateButton.disabled = true;
        resultActions.style.display = 'none';
        imageResultArea.innerHTML = `<div class="loading-spinner"></div><p>图片生成中，请稍候...</p>`;

        try {
            let inputImages = [];
            if (currentCaseImageUrl) {
                // Fetch the actual image from the case's URL
                const imageResponse = await fetch(currentCaseImageUrl);
                if (!imageResponse.ok) {
                    throw new Error(`无法加载案例图片: ${imageResponse.status} - ${imageResponse.statusText}`);
                }
                const imageBlob = await imageResponse.blob();
                const filename = currentCaseImageUrl.substring(currentCaseImageUrl.lastIndexOf('/') + 1);
                const inputFile = new File([imageBlob], filename, { type: imageBlob.type });
                inputImages = [inputFile];
            } else {
                // If no case image, use a dummy image as the API requires an input image
                inputImages = [createDummyImageFile()];
            }
            
            const apiKey = getDecodedApiKey();
            if (!apiKey) {
                throw new Error('API Key is missing or invalid.');
            }
            const response = await editImage(prompt, inputImages, apiKey);
            console.log('API Response:', response);

            if (response && response.data && response.data.length > 0 && response.data[0].b64_json) {
                generatedImageBase64 = response.data[0].b64_json;
                const imgElement = document.createElement('img');
                imgElement.src = `data:image/png;base64,${generatedImageBase64}`;
                imgElement.alt = 'Generated AI Image';
                
                imageResultArea.innerHTML = ''; // Clear loading spinner and previous messages
                imageResultArea.appendChild(imgElement);

                userCreditManager.decrementCredits();

                // GA4 event: generation_success
                if (typeof gtag === 'function') {
                    gtag('event', 'generation_success', {
                        'prompt_length': prompt.length,
                        'has_case_image': !!currentCaseImageUrl,
                        'credits_remaining': userCreditManager.getRemainingCredits(),
                        'event_category': 'Generation',
                        'event_label': 'Image Generation Successful'
                    });
                }

                resultActions.style.display = 'flex';
                downloadButton.disabled = false;
                regenerateButton.disabled = false;
            } else {
                throw new Error('API响应中未找到图片数据。');
            }
        } catch (error) {
            console.error('Image generation failed:', error);
            imageResultArea.innerHTML = `<p class="error-message">生成失败: ${error.message}</p>`;

            // GA4 event: generation_fail
            if (typeof gtag === 'function') {
                gtag('event', 'generation_fail', {
                    'prompt_length': prompt ? prompt.length : 0,
                    'has_case_image': !!currentCaseImageUrl,
                    'error_reason': error.message,
                    'event_category': 'Generation',
                    'event_label': 'Image Generation Failed'
                });
            }

        } finally {
            promptInput.disabled = false;
            updateGenerateButtonCredits();
        }
    });

    // Download button click handler
    downloadButton.addEventListener('click', () => {
        if (generatedImageBase64) {
            downloadBase64Image(generatedImageBase64, 'nanobanana_generated_image.png');
        } else {
            console.warn('No image available to download.');
            showToast('没有图片可以下载。请先生成一张图片。'); // Use toast for download warning
        }
    });

    // Regenerate button click handler (simply re-triggers the generate process)
    regenerateButton.addEventListener('click', () => {
        generateButton.click();
    });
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