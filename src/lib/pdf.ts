import * as pdfjs from "pdfjs-dist";
// @ts-ignore
import pdfjsWorkerUrl from "pdfjs-dist/build/pdf.worker.mjs?url";

// Configure PDF.js worker using local file to avoid CORS/network issues
pdfjs.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export async function extractTextFromPDF(file: File): Promise<string> {
  const timeoutPromise = new Promise<never>((_, reject) => 
    setTimeout(() => reject(new Error("PDF extraction timed out. Falling back to server.")), 60000)
  );

  const extractionPromise = (async () => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      console.log(`PDF loaded: ${pdf.numPages} pages`);
      let fullText = "";
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        
        let lastY = -1;
        let pageText = "";
        
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const currentY = Math.round(item.transform[5]);
          
          if (lastY !== -1 && Math.abs(lastY - currentY) > 5) {
            pageText += "\n";
          }
          pageText += item.str;
          lastY = currentY;
        }
        
        // Formatting heuristics for MCQs and Explanations
        pageText = pageText
          // Add double newline before Question numbers (e.g., "1.", "12.", "Q1.")
          .replace(/\n(Q?[0-9]{1,3}\.)/g, '\n\n$1')
          // Add newline before Options (e.g., "(A)", "A.", "a)")
          .replace(/\n(\([A-D]\)|[A-D]\.|[a-d]\))/g, '\n  $1')
          // Add double newline before Explanations
          .replace(/\n(Explanation|Answer|Ans|Solution)\s*:/gi, '\n\n**$1:**\n');

        fullText += `\n\n[ PAGE ${i} / ${pdf.numPages} ]\n\n` + pageText + "\n\n";
      }
      
      if (!fullText.trim()) {
        throw new Error("No text found in PDF (it might be a scanned image)");
      }
      
      return fullText;
    } catch (error) {
      console.error("PDF Extraction Error:", error);
      throw error;
    }
  })();

  return Promise.race([extractionPromise, timeoutPromise]);
}
