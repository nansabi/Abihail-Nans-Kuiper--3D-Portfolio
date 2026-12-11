import { NextResponse } from "next/server";
import { PROFILE } from "@/data/portfolio";

interface ContactPayload {
  name?: string;
  email?: string;
  message?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ContactPayload;
    const name = body.name?.trim() ?? "";
    const email = body.email?.trim() ?? "";
    const message = body.message?.trim() ?? "";

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (!message || message.length < 10) {
      return NextResponse.json(
        { error: "Please enter a message (at least 10 characters)." },
        { status: 400 }
      );
    }

    // Optional server-side Resend delivery if RESEND_API_KEY is configured
    const resendKey = process.env.RESEND_API_KEY;
    const resendTo = process.env.CONTACT_TO_EMAIL || PROFILE.email;
    if (resendKey) {
      const upstream = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from:
            process.env.RESEND_FROM_EMAIL || "Portfolio <onboarding@resend.dev>",
          to: [resendTo],
          reply_to: email,
          subject: `[3D Devfolio] Transmission from ${name}`,
          text: `From: ${name} <${email}>\n\n${message}`,
        }),
      });

      if (!upstream.ok) {
        return NextResponse.json(
          { error: "Email delivery service failed." },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        delivered: true,
        provider: "resend",
        message: `Transmission delivered to ${resendTo}.`,
      });
    }

    // Validated; client submits directly to Web3Forms (avoids server-side 403)
    return NextResponse.json({
      ok: true,
      delivered: false,
      provider: "client-web3forms",
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }
}
