/**
 * Utility function to call the nano banana image editing API.
 * As per PRD, this function handles the form data and fetch request.
 *
 * NOTE: For V1.0, the API_KEY is passed as an argument after client-side obfuscation.
 * In a production environment, this key should ideally be handled via a server-side
 * proxy (e.g., Cloudflare Workers) to ensure true security and avoid direct exposure.
 */

/**
 * Calls the "nano banana" model API for image generation/editing.
 * @param {string} prompt - The text prompt describing the desired image modification/generation.
 * @param {File[]} inputImages - An array of File objects. Typically, the first is the image to edit, others are references.
 * @param {string} apiKey - The API key for authorization.
 * @param {File | null} [maskFile=null] - (Optional) A File object for the mask.
 * @returns {Promise<any>} A promise that resolves with the API's JSON response containing the generated image data.
 * @throws {Error} If the prompt is empty, no input images are provided, or the API request fails.
 */
export async function editImage(prompt, inputImages, apiKey, maskFile = null) {
  if (!prompt || prompt.trim() === '') {
    throw new Error("提示词不能为空。");
  }

  // Ensure at least one input image is provided, even if it's a placeholder for text-to-image scenarios
  // For 'image edits' as per the PRD, inputImages is crucial.
  if (!inputImages || inputImages.length === 0) {
    throw new Error("必须至少提供一张输入图片。");
  }

  if (!apiKey || apiKey.trim() === '') {
    throw new Error("API Key缺失。");
  }

  const endpoint = 'https://api.tu-zi.com/v1/images/edits';

  const body = new FormData();
  body.append('prompt', prompt);
  body.append('model', 'gemini-2.5-flash-image');
  
  // Loop through and append all input images
  inputImages.forEach((file, index) => {
    body.append('image', file);
  });

  // If a mask file is provided, append it
  if (maskFile) {
    body.append('mask', maskFile);
  }

  // Other fixed parameters as per PRD
  body.append('size', '1024x1024');
  body.append('response_format', 'b64_json');

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`
      // Note: 'Content-Type' header is automatically set to 'multipart/form-data'
      // when using FormData, so we don't set it manually.
    },
    body: body
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorMessage = `API 请求失败: ${response.status}`;
    try {
        const errorJson = JSON.parse(errorText);
        // The error message from the API might be in error.message
        if (errorJson.error && errorJson.error.message) {
            errorMessage += ` - ${errorJson.error.message}`;
        } else if (errorJson.message) {
            errorMessage += ` - ${errorJson.message}`;
        } else {
            errorMessage += ` - ${errorText}`;
        }
    } catch (e) {
        errorMessage += ` - ${errorText}`;
    }
    throw new Error(errorMessage);
  }

  return response.json();
}