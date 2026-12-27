
"use client";

import { useState } from "react";

export function CopyCertificateCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setError("");

      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setError("Unable to copy. Please select the ID manually.");
    }
  }

  return (
    <div className="eh-certificate-copy">
      <button
        type="button"
        className="eh-button secondary"
        onClick={copyCode}
      >
        {copied ? "Copied!" : "Copy Certificate ID"}
      </button>

      {error && <p role="alert">{error}</p>}

      <span className="sr-only" aria-live="polite">
        {copied ? "Certificate ID copied" : ""}
      </span>
    </div>
  );
}
