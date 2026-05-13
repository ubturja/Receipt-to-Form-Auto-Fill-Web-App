import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

const responseSchema = {
  type: "OBJECT",
  properties: {
    merchant_name: {
      type: "OBJECT",
      properties: {
        value: { type: "STRING", description: "The name of the merchant on the receipt. Return null if unreadable.", nullable: true },
        needs_review: { type: "BOOLEAN", description: "True if the AI is uncertain or the text was hard to read, false otherwise." },
      },
      required: ["value", "needs_review"],
    },
    date: {
      type: "OBJECT",
      properties: {
        value: { type: "STRING", description: "The date of the transaction in YYYY-MM-DD format. Return null if unreadable.", nullable: true },
        needs_review: { type: "BOOLEAN", description: "True if the AI is uncertain or the text was hard to read, false otherwise." },
      },
      required: ["value", "needs_review"],
    },
    sst_tax: {
      type: "OBJECT",
      properties: {
        value: { type: "NUMBER", description: "SST or tax amount. Return null if missing.", nullable: true },
        needs_review: { type: "BOOLEAN", description: "True if the AI is uncertain or the text was hard to read, false otherwise." },
      },
      required: ["value", "needs_review"],
    },
    discounted_amount: {
      type: "OBJECT",
      properties: {
        value: { type: "NUMBER", description: "Discounted amount if any. Return null if missing.", nullable: true },
        needs_review: { type: "BOOLEAN", description: "True if the AI is uncertain or the text was hard to read, false otherwise." },
      },
      required: ["value", "needs_review"],
    },
    total_amount: {
      type: "OBJECT",
      properties: {
        value: { type: "NUMBER", description: "The total amount of the transaction. Return null if unreadable.", nullable: true },
        needs_review: { type: "BOOLEAN", description: "True if the AI is uncertain or the text was hard to read, false otherwise." },
      },
      required: ["value", "needs_review"],
    },
    currency: {
      type: "OBJECT",
      properties: {
        value: { type: "STRING", description: "The currency of the transaction (e.g. USD, EUR). Return null if unreadable.", nullable: true },
        needs_review: { type: "BOOLEAN", description: "True if the AI is uncertain or the text was hard to read, false otherwise." },
      },
      required: ["value", "needs_review"],
    },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          item_name: {
            type: "OBJECT",
            properties: {
              value: { type: "STRING", description: "Name of the line item.", nullable: true },
              needs_review: { type: "BOOLEAN", description: "True if uncertain." },
            },
            required: ["value", "needs_review"],
          },
          quantity: {
            type: "OBJECT",
            properties: {
              value: { type: "NUMBER", description: "Quantity of the item. Return null if missing.", nullable: true },
              needs_review: { type: "BOOLEAN", description: "True if uncertain." },
            },
            required: ["value", "needs_review"],
          },
          unit_price: {
            type: "OBJECT",
            properties: {
              value: { type: "NUMBER", description: "Unit price. Return null if missing.", nullable: true },
              needs_review: { type: "BOOLEAN", description: "True if uncertain." },
            },
            required: ["value", "needs_review"],
          },
          total_item_price: {
            type: "OBJECT",
            properties: {
              value: { type: "NUMBER", description: "Total price for this line item. Return null if missing.", nullable: true },
              needs_review: { type: "BOOLEAN", description: "True if uncertain." },
            },
            required: ["value", "needs_review"],
          },
        },
        required: ["item_name", "quantity", "unit_price", "total_item_price"],
      },
    },
  },
  required: ["merchant_name", "date", "sst_tax", "discounted_amount", "total_amount", "currency", "items"],
};

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'Server configuration error: Gemini API key is missing.' },
        { status: 500 }
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON payload provided.' },
        { status: 400 }
      );
    }

    const { imageBase64, mimeType } = body;

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid imageBase64 in request body.' },
        { status: 400 }
      );
    }

    const supportedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const resolvedMimeType = mimeType || 'image/jpeg';

    if (!supportedMimeTypes.includes(resolvedMimeType)) {
      return NextResponse.json(
        { error: `Unsupported MIME type: ${resolvedMimeType}. Supported types are image/jpeg, image/png, image/webp.` },
        { status: 400 }
      );
    }

    const systemInstruction = 'Extract all top-level receipt data and every single line item. If a specific value like SST, discount, quantity, or unit price is missing or not applicable, return null for that value. Continue to handle Malaysian currency formats cleanly (strip RM/MYR). Return ONLY a valid JSON object. If the receipt text is blurry, handwritten, or ambiguous, flag the specific field as needing review.';

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                data: imageBase64,
                mimeType: resolvedMimeType
              }
            }
          ]
        }
      ],
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: responseSchema,
      }
    });

    if (!response.text) {
      throw new Error("No text returned from the model.");
    }

    let parsedResponse;
    try {
      parsedResponse = JSON.parse(response.text);
    } catch {
      return NextResponse.json(
        { error: 'Failed to parse model response as JSON.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ data: parsedResponse }, { status: 200 });

  } catch (error) {
    console.error('Error during receipt extraction:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred during processing.';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
