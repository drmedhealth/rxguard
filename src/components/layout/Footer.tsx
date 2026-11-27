import { DISCLAIMER_TEXT } from "./Disclaimer";

export function Footer() {
  return (
    <footer className="border-line mt-24 border-t print:hidden">
      <div className="text-muted mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:px-6 md:grid-cols-3">
        <div>
          <p className="text-fg font-semibold">RxGuard</p>
          <p className="mt-2">Open-source, local-first medication safety. MIT licensed.</p>
        </div>
        <div>
          <p className="text-fg font-semibold">Data sources</p>
          <p className="mt-2">
            Drug names from{" "}
            <a
              className="text-accent underline underline-offset-2"
              href="https://lhncbc.nlm.nih.gov/RxNav/"
              target="_blank"
              rel="noreferrer"
            >
              NLM RxNav / RxNorm
            </a>
            . Label text from{" "}
            <a
              className="text-accent underline underline-offset-2"
              href="https://open.fda.gov/"
              target="_blank"
              rel="noreferrer"
            >
              openFDA
            </a>
            . This product uses publicly available data from the U.S. National Library of Medicine
            (NLM), NIH, DHHS; NLM is not responsible for the product and does not endorse or
            recommend it. openFDA data is not intended for clinical decisions and is not endorsed by
            the FDA.
          </p>
        </div>
        <div>
          <p className="text-fg font-semibold">Important</p>
          <p className="mt-2">{DISCLAIMER_TEXT}</p>
        </div>
        <p className="border-line text-muted border-t pt-6 text-center md:col-span-3">
          Developed by <span className="text-fg font-semibold">Dr. Nilesh Panchal</span>
        </p>
      </div>
    </footer>
  );
}
