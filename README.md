# AI Intern Assessment - Receipt-to-Form Auto-Fill Web App

This is a full-stack Next.js application that leverages generative AI to extract structured data directly from receipt images. The system processes document payloads via the Google Gemini API and strictly formats the extracted data into an editable UI form, securely storing the validated results locally within the browser.

## Tech Stack

*   **Frontend & Backend:** Next.js 15 (App Router), TypeScript, Tailwind CSS
*   **AI/LLM:** Google Gemini 1.5 Flash (via `@google/genai` SDK)
*   **Storage:** Browser `localStorage`

## Setup & Execution Instructions

To run this application locally, follow these steps:

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/ubturja/receipt-to-form-auto-fill.git
    cd receipt-to-form-auto-fill
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Configure environment variables:**
    Create a `.env.local` file in the root directory of the project and provide your Gemini API key:
    ```bash
    GEMINI_API_KEY=your_api_key_here
    ```

4.  **Start the development server:**
    ```bash
    npm run dev
    ```

The application will be accessible at `http://localhost:3000`.

## Architecture & Engineering Decisions

*   **Gemini 1.5 Flash Selection:** The Google Gemini 1.5 Flash model was chosen explicitly for its fast inference speeds and robust native multimodal capabilities. This makes it highly efficient for direct OCR text extraction and spatial data comprehension directly from raw image binaries.
*   **Strict JSON Enforcement:** To prevent the model from generating hallucinated conversational padding, the extraction route enforces a strict JSON output by defining a precise `responseSchema`. This guarantees the frontend receives highly predictable, strictly-typed data payloads that seamlessly bind to the component states without requiring complex RegEx parsing.
*   **Next.js Hydration Safety:** To avoid React server-hydration mismatch errors common with client-side caching mechanisms, the application implements safe mount-checking hooks. This guarantees that the server-rendered DOM does not conflict with the client-side `localStorage` array, ensuring a stable transition during the initial paint sequence.

## Known Limitations & Future Improvements

To transition this proof-of-concept into a highly scalable, production-ready enterprise application, the following architectural improvements are planned:

*   **Database Migration:** Transitioning from browser `localStorage` to a robust relational database (PostgreSQL) using Prisma ORM for persistent, cross-device record keeping.
*   **Authentication & Security:** Implementing Auth.js (NextAuth) to secure the dashboard and bind extracted records to specific user accounts.
*   **Batch Processing:** Expanding the upload dropzone to accept multiple files simultaneously and process them in parallel using an asynchronous job queue.
*   **Pre-processing Tools:** Integrating a lightweight client-side image editor allowing users to crop or rotate sideways photos before sending them to the AI, improving extraction accuracy.
