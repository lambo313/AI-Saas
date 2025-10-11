import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import Replicate from "replicate";

import { increaseApiLimit, checkApiLimit } from "@/lib/api-limit";
import { checkSubscription } from "@/lib/subscription";


const replicate = new Replicate({
    auth: process.env.REPLICATE_API_TOKEN || "",
});


export async function POST(
    req: Request
)   {
    try {
        const { userId } = await auth();
        const body = await req.json();
        const { prompt } = body;

        if (!userId) {
            return new NextResponse("Unauthorized", {status: 401})
        }

        if (!replicate.auth) {
            return new NextResponse("Replicate API Token not configured", { status: 500})
        }

        if (!prompt) {
            return new NextResponse("Prompt is required", { status: 400})
        }

        const freeTrial = await checkApiLimit();
        const isPro = await checkSubscription();

        if (!freeTrial && !isPro ) {
            return new NextResponse("Free trial has expired.", {status: 403});
        }

        const response = await replicate.run(
            "anotherjesse/zeroscope-v2-xl:9f747673945c62801b13b84701c783929c0ee784e4748ec062204894dda1a351",
            {
              input: {
                prompt: prompt
              }
            }
          );
          
        if (!isPro) {
            await increaseApiLimit();
        }

        return NextResponse.json(response);

    } catch (error: any) {
        console.log("[VIDEO_ERROR]", error);
        
        // Handle specific Replicate API errors
        if (error.response?.status === 402) {
            return new NextResponse("Insufficient Replicate credits. Please add credits to your Replicate account.", { status: 402 });
        }
        
        if (error.response?.status === 401) {
            return new NextResponse("Invalid Replicate API token", { status: 500 });
        }
        
        return new NextResponse("Internal error", { status: 500})
    }
};