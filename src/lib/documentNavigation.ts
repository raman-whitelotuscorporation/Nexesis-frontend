import { getDocumentViewUrl } from "@/lib/api";

/**
 * Open browser-previewable files in a new tab. For formats Chrome downloads,
 * close the temporary tab and start the attachment download from the current
 * application tab so the user is never left on about:blank.
 */
export async function openDocumentFromApplication(docId: string): Promise<void> {
  // This must happen synchronously during the click to avoid popup blockers.
  const previewTab = window.open("about:blank", "_blank");

  try {
    const view = await getDocumentViewUrl(docId);

    if (view.disposition === "attachment") {
      if (previewTab && !previewTab.closed) previewTab.close();

      const link = document.createElement("a");
      link.href = view.url;
      link.target = "_self";
      link.rel = "noopener noreferrer";
      link.download = view.filename;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.focus();
      return;
    }

    if (previewTab && !previewTab.closed) {
      previewTab.opener = null;
      previewTab.location.replace(view.url);
      return;
    }

    // Popup-blocked fallback: keep the app intact and let the user try again
    // after allowing popups for this site rather than navigating to a blank tab.
    throw new Error("Your browser blocked the document preview. Allow popups for this application and try again.");
  } catch (error) {
    if (previewTab && !previewTab.closed) previewTab.close();
    throw error;
  }
}
