/* Study 5 (image version of Exp 5), browser version: jsPsych 8, behavioural only.
 *
 * Same design as the PsychoPy version: trial lists come from design.py
 * (python design.py --export-web 1-52 -> trials/S001.json ...). Same sequences per participant number.
 *
 * URL parameters (index.html?id=<SONA code>&...):
 *   id=abc123     SONA survey code (used for the credit link and the file name)
 *   subj=7        trial list 1-52 (tests; also used as participant number). Without it: the
 *                 assignment service (Apps Script, ../assign_apps_script.gs, URL in index.html) gives
 *                 the lowest participant number not completed and not held by a session started in
 *                 the last 2 h; list = (participant - 1) mod 52 + 1. Completed participants are thus
 *                 numbered 1, 2, 3, ... without gaps. The number is confirmed only after the full file
 *                 is saved. Without a service URL: DataPipe's condition counter (leaves gaps).
 *                 If both fail: random list, no participant number (P xxx).
 *   list=17&p=101 refill: trial list 17, participant number 101, a real run (uploads, not a test),
 *                 no DataPipe condition request. check_lists.py prints these links.
 *   lang=de|en    language; without it the participant chooses on the first page
 *   demo=1        demo for visitors (homepage "Try the demo"): like quick=1, random trial list,
 *                 no info form, no DataPipe call, nothing saved or uploaded
 *   quick=1       short test run: blocks 1, 2, 5, 6 with 4 trials each, 4 recognition trials
 *   auto=1        simulated responses (tests only; nothing is uploaded)
 * Flow: language choice -> info form -> fullscreen -> instructions -> 10 practice trials (images
 * outside the pool, never shown again) -> 100 blocks -> recognition -> upload.
 * Layout: the credit-card step (virtual chinrest without the blind-spot test) gives CSS px per cm;
 * the layout is then shown at the lab's physical size (Geom.refCmPerPx) and shrunk if it does not
 * fit the window (scale saved with every trial). Participants are asked to sit about 70 cm away
 * (instruction only, not measured). An implausible card result falls back to MATLAB px (scale 1). Before every trial: back to fullscreen if it was left.
 * Data: DataPipe (-> Google Drive) as JSON, only the full file at the end (no part files):
 * Img5_P007_L007_<SONA id>_<date>_full.json. Test runs get the prefix TEST_. Without a DataPipe
 * id, or if the upload fails, the participant downloads the file (and e-mails it).
 * web_to_txt.py converts the JSON into the MATLAB-format text files for the R scripts.
 */

const P = new URLSearchParams(window.location.search);
let LANG = ["de", "en"].includes(P.get("lang")) ? P.get("lang") : null;   // null: participant chooses
const DEMO = P.get("demo") === "1";      // demo (homepage "Try the demo"): short run, nothing saved or uploaded
const QUICK = P.get("quick") === "1" || DEMO;
const AUTO = P.get("auto") === "1";

const ONLINE = {
  datapipeId: "mOWOBOuU1R7T",       // DataPipe experiment -> OSF / Google Drive
  assignUrl: window.STUDY_ASSIGN_URL || "",   // Apps Script web app (../assign_apps_script.gs): gap-free numbers
  nLists: 52,                       // trial lists trials/S001-S052.json (= DataPipe conditions; groups of 4)
  sonaCompletionUrl: "https://lmu-psy.sona-systems.com/webstudy_credit.aspx?experiment_id=838&credit_token=02f2be07a8234b70b3ffd07175f72a6d&survey_code=",            // SONA "client-side completion URL", ending in survey_code=
  contact: window.STUDY_CONTACT || "",
};
const SONA_ID = (P.get("id") || "").replace(/[^A-Za-z0-9_-]/g, "");
const FROM_SONA = SONA_ID !== "" && SONA_ID !== "SURVEY_CODE";
const IS_TEST = P.has("subj") || QUICK || AUTO;
const UPLOAD = !!ONLINE.datapipeId && !AUTO && !DEMO;   // simulated runs and the demo never upload
const MARGIN = 20;                  // px kept free around the layout
const MIN_SCALE = 0.6;              // shown below 60% of the intended size: note to the participant
const CARD_PX_PER_CM_OK = [10, 150];   // plausible CSS px per cm; outside -> card result ignored

const TXTS = {
  de: {
    mobile: "<p>Vielen Dank für Ihr Interesse an unserer Studie!</p><p>Eine Teilnahme ist leider nur an einem <b>Computer oder Laptop mit Maus (bzw. Touchpad) und Tastatur</b> möglich, " +
      "nicht mit einem Smartphone oder Tablet. Bitte öffnen Sie den Link noch einmal an einem Computer.</p><p>Es wurden keine Daten gespeichert.</p>",
    consent: (mail) => "<div class='left'><h2>Teilnahmeinformation und Einverständnis</h2>" +
      "<p><b>Worum geht es?</b> In dieser Studie untersuchen wir, wie schnell und genau Menschen auf visuelle Reize reagieren. " +
      "Sie sehen kurze Bildfolgen und geben per Pfeiltaste an, ob eine Ampel rot oder grün ist. Die genaue Anleitung folgt.</p>" +
      "<p><b>Dauer:</b> etwa <b>55–60 Minuten</b>, mit kurzen Pausen.</p>" +
      "<p class='notice'>Die Pausen sind zeitlich begrenzt: nach je 5 Blöcken höchstens 1 Minute, nach je 20 Blöcken eine längere Pause von höchstens 3 Minuten. " +
      "Danach geht das Experiment automatisch weiter. Sie können jede Pause auch früher beenden, indem Sie einfach die Leertaste drücken. Bitte planen Sie die Zeit ohne Unterbrechungen ein.</p>" +
      "<p class='box-green'><b>Genauigkeit:</b> Bitte arbeiten Sie während des gesamten Experiments <b>konzentriert und so genau wie möglich</b>. " +
      "Ihre Daten sind für uns nur verwertbar, wenn Sie die Aufgabe ernsthaft bearbeiten. " +
      "<b>Wir prüfen Genauigkeit und Reaktionszeiten jedes Datensatzes.</b></p>" +
      "<p><b>Versuchspersonenstunden:</b> Die Gutschrift erfolgt <b>nur bei vollständiger Teilnahme</b>, also wenn Sie das Experiment " +
      "bis zum Ende durchführen und Ihr vollständiger Datensatz gespeichert wurde. Sie erhalten sie am Ende über den Knopf „Weiter zu SONA“.</p>" +
      "<p><b>Freiwilligkeit:</b> Die Teilnahme ist freiwillig. Sie können jederzeit ohne Angabe von Gründen abbrechen, " +
      "indem Sie das Browserfenster schließen (dann allerdings ohne Gutschrift).</p>" +
      "<p><b>Daten:</b> Gespeichert werden Ihre Tastendrücke und Reaktionszeiten, Alter, Geschlecht, Händigkeit sowie technische Angaben " +
      "zu Browser und Bildschirm, ohne Namen (nur mit Ihrem SONA-Code). Die Daten werden erst <b>am Ende</b> übertragen. " +
      "<b>Bitte laden Sie am Ende zusätzlich die angebotene Datendatei herunter und bewahren Sie sie auf, bis Ihnen die Teilnahme " +
      "gutgeschrieben wurde</b>, damit bei einem Übertragungsfehler nichts verloren geht.</p>" +
      "<p class='box-yellow'><b>Voraussetzungen:</b> ein Computer oder Laptop mit Tastatur (kein Tablet oder Smartphone), ein ruhiger Raum ohne Unterbrechungen. " +
      "Bitte schalten Sie Ihr Handy stumm und schließen Sie andere Programme. Bitte nehmen Sie nur einmal teil.</p>" +
      `<p><b>Kontakt</b> bei Fragen oder Problemen: ${mail}</p></div>`,
    consentCheck: "Ich habe die Informationen gelesen und bin mit der Teilnahme einverstanden.",
    info: "<p>Bitte machen Sie ein paar Angaben zu Ihrer Person.</p>",
    age: "Alter (Jahre)", gender: "Geschlecht", genderOpts: [["F", "weiblich"], ["M", "männlich"], ["D", "divers"]],
    hand: "Händigkeit", handOpts: [["R", "rechts"], ["L", "links"]], next: "Weiter",
    fullscreen: "<p>Das Experiment läuft im Vollbild.</p>",
    fullscreenLost: "<p>Das Experiment hat den Vollbildmodus verlassen.</p><p>Bitte klicken Sie auf „Weiter“, um zum Vollbild zurückzukehren.</p>",
    tooSmall: "<p>Ihr Browserfenster ist recht klein; die Bilder werden verkleinert dargestellt.</p>" +
      "<p>Wenn möglich, nutzen Sie bitte einen größeren Bildschirm.</p><p>Drücken Sie die Leertaste, um fortzufahren.</p>",
    card: "<p>Bitte halten Sie eine Karte im Scheckkartenformat (z. B. EC-Karte, Personalausweis, Krankenkassenkarte) " +
      "an den Bildschirm und ziehen Sie die untere rechte Ecke des Rechtecks, bis es genauso groß ist wie die Karte.</p>" +
      "<p>Ohne Karte: Messen Sie mit einem Lineal, bis das Rechteck 8,56 cm breit ist.</p>",
    cardButton: "Klicken Sie hier, wenn das Rechteck die richtige Größe hat",
    distance: "<p>Bitte setzen Sie sich für das ganze Experiment etwa <b>70 cm</b> (etwa eine Armlänge) " +
      "vom Bildschirm entfernt hin und bleiben Sie möglichst so sitzen.</p><p>Drücken Sie die Leertaste, um fortzufahren.</p>",
    up: "NACH OBEN", down: "NACH UNTEN",
    welcome: (red, green) => "<p>Willkommen!</p><p>Sie sehen gleich Folgen von Bildern.<br>Eines der Bilder ist eine Ampel.</p>" +
      `<p>Bei einer <b>ROTEN</b> Ampel drücken Sie die Pfeiltaste <b>${red}</b>.<br>` +
      `Bei einer <b>GRÜNEN</b> Ampel drücken Sie die Pfeiltaste <b>${green}</b>.</p>` +
      "<p>Antworten Sie <b>so schnell und so genau wie möglich</b>.</p>" +
      "<p>Bitte arbeiten Sie während des gesamten Experiments <b>konzentriert und so genau wie möglich</b>. " +
      "Ihre Daten sind für uns nur verwertbar, wenn Sie die Aufgabe ernsthaft bearbeiten. Wir prüfen Genauigkeit und Reaktionszeiten jedes Datensatzes.</p>" +
      "<p>Bitte bleiben Sie im Vollbildmodus und wechseln Sie nicht in andere Fenster. Pausen sind nur in den vorgesehenen Pausen möglich.</p>" +
      "<p class='notice'>WICHTIG – Die Pausen sind zeitlich begrenzt:<br>nach je 5 Blöcken eine kurze Pause von höchstens <u>1 Minute</u>,<br>" +
      "nach je 20 Blöcken eine längere Pause von höchstens <u>3 Minuten</u>.<br>Ein Countdown zeigt die verbleibende Zeit. " +
      "Danach geht das Experiment <u>automatisch</u> weiter.<br>Wenn Sie früher weitermachen möchten, drücken Sie einfach die <u>Leertaste</u>.<br>Bitte bleiben Sie auch in den Pausen am Platz.</p>" +
      "<p>Zuerst folgen einige Übungsdurchgänge. Drücken Sie die Leertaste, um die Übung zu starten.</p>",
    practiceEnd: "<p>Die Übung ist beendet.</p><p>Jetzt beginnt das eigentliche Experiment: 100 kurze Blöcke mit regelmäßigen Pausen (insgesamt etwa 50 Minuten).</p>" +
      "<p class='notice'>Zur Erinnerung: Pausen dauern höchstens 1 Minute, nach je 20 Blöcken höchstens 3 Minuten. Danach geht es automatisch weiter. Mit der Leertaste können Sie eine Pause jederzeit früher beenden.</p>" +
      "<p>Bitte bleiben Sie bis zum Ende <b>konzentriert</b> und antworten Sie so schnell und so genau wie möglich.</p><p>Drücken Sie die Leertaste, um zu beginnen.</p>",
    breakHead: (d, n, long) => `<p>${long ? "Längere Pause (höchstens 3 Minuten)." : "Kurze Pause (höchstens 1 Minute). Nach je 20 Blöcken gibt es eine längere Pause (höchstens 3 Minuten)."}</p><p>Sie haben Abschnitt ${d} von ${n} geschafft.</p>`,
    breakLeft: "Das Experiment geht automatisch weiter in:",
    breakWait: (s) => `<p>In ${s} Sekunden können Sie mit der Leertaste weitermachen …</p>`,
    breakGo: "<p>Wenn Sie bereit sind, drücken Sie einfach die <b>Leertaste</b>, um die Pause früher zu beenden.</p>",
    breakSoon: "<p class='notice'>Gleich geht es weiter! Bitte legen Sie die Finger auf die Pfeiltasten.</p>",
    breakStats: (acc, rt) => `<p>Richtig: ${acc} %&nbsp;&nbsp;&nbsp;&nbsp;Mittlere Reaktionszeit: ${rt} ms</p>`,
    breakWarn: "<p class='warn'>In diesem Abschnitt waren Sie weniger genau. Bitte achten Sie wieder genau auf die Farbe der Ampel.</p>",
    wrong: "Falsch!",
    recog: (n) => "<p>Das Experiment ist fast geschafft.</p>" +
      "<p>Ohne dass Sie es wussten, wurde die Hälfte aller Bildfolgen immer wieder wiederholt: " +
      `Einige Folgen haben Sie jeweils etwa ${n}-mal gesehen.</p>` +
      "<p>Im nächsten Teil möchten wir herausfinden, ob Sie diese wiederholten Folgen als solche erkennen.</p>" +
      "<p>Sie sehen jetzt 10 Folgen nacheinander. Die Hälfte davon haben Sie schon oft gesehen, die anderen 5 sind völlig neu.</p>" +
      "<p>Bitte schauen Sie sich jede Folge vollständig an. Drücken Sie danach <b>J</b>, wenn Sie glauben, " +
      "die Folge schon gesehen zu haben, und <b>N</b>, wenn nicht.</p>" +
      "<p>Sie haben dafür beliebig viel Zeit. Wenn Sie unsicher sind, raten Sie bitte.</p>" +
      "<p>Drücken Sie die Leertaste, um weiterzumachen.</p>",
    demoEnd: "<h2>Ende der Demo</h2><p>Das war eine kurze Demo-Version. Es wurden keine Daten gespeichert oder übertragen.</p>" +
      "<p>Sie können das Fenster jetzt schließen.</p>",
    saving: "<p>Der Wiedererkennungstest ist beendet. Vielen Dank!</p><p>Die Daten werden gespeichert, bitte warten und das Fenster nicht schließen …</p>",
    savedOk: "<h2>Vielen Dank für Ihre Teilnahme!</h2><p>Ihre Daten wurden erfolgreich übertragen.</p>" +
      "<p><b>Bitte laden Sie zur Sicherheit noch die Datendatei herunter und bewahren Sie sie auf, bis Ihnen die Teilnahme gutgeschrieben wurde:</b></p>",
    savedFail: (err, mail) => `<h2>Vielen Dank für Ihre Teilnahme!</h2><p>Leider konnten die Daten nicht automatisch gespeichert werden (${err}).</p>` +
      `<p>Bitte laden Sie die Datei herunter und schicken Sie sie per E-Mail an: ${mail}</p>`,
    download: "Datei herunterladen", toSona: "Weiter zu SONA (Gutschrift)", closeWindow: "Danach können Sie das Fenster schließen.",
    then: "Danach (für die Gutschrift bitte unbedingt klicken):",
    experimenter: "die Versuchsleitung",
  },
  en: {
    mobile: "<p>Thank you for your interest in our study!</p><p>Unfortunately, you can only take part on a <b>computer or laptop with a mouse (or touchpad) and keyboard</b>, " +
      "not on a smartphone or tablet. Please open the link again on a computer.</p><p>No data have been saved.</p>",
    consent: (mail) => "<div class='left'><h2>Participant information and consent</h2>" +
      "<p><b>What is this about?</b> In this study we examine how quickly and accurately people respond to visual stimuli. " +
      "You will see short sequences of images and indicate with an arrow key whether a traffic light is red or green. Detailed instructions follow.</p>" +
      "<p><b>Duration:</b> about <b>55–60 minutes</b>, with short breaks.</p>" +
      "<p class='notice'>The breaks are time-limited: at most 1 minute after every 5 blocks, and a longer break of at most 3 minutes after every 20 blocks. " +
      "After that the experiment continues automatically. You can also end any break earlier by simply pressing the space bar. Please plan this time without interruptions.</p>" +
      "<p class='box-green'><b>Accuracy:</b> Please stay <b>focused and respond as accurately as possible</b> throughout the experiment. " +
      "Your data are only usable if you take the task seriously. <b>We check the accuracy and response times of every data set.</b></p>" +
      "<p><b>Credit:</b> Credit is granted <b>only for complete participation</b>, i.e. if you finish the experiment and your complete " +
      "data set has been saved. You receive it at the end via the button “Continue to SONA”.</p>" +
      "<p><b>Voluntary participation:</b> Participation is voluntary. You can stop at any time without giving reasons by closing " +
      "the browser window (but then without credit).</p>" +
      "<p><b>Data:</b> We store your key presses and response times, age, gender, handedness and technical details of your browser " +
      "and screen, without your name (only with your SONA code). The data are sent only <b>at the end</b>. " +
      "<b>Please also download the data file offered at the end and keep it until your participation has been credited</b>, " +
      "so that nothing is lost if the transfer fails.</p>" +
      "<p class='box-yellow'><b>Requirements:</b> a computer or laptop with a keyboard (no tablet or smartphone) and a quiet room without interruptions. " +
      "Please silence your phone and close other programs. Please take part only once.</p>" +
      `<p><b>Contact</b> for questions or problems: ${mail}</p></div>`,
    consentCheck: "I have read the information and agree to take part.",
    info: "<p>Please tell us a few things about yourself.</p>",
    age: "Age (years)", gender: "Gender", genderOpts: [["F", "female"], ["M", "male"], ["D", "diverse"]],
    hand: "Handedness", handOpts: [["R", "right"], ["L", "left"]], next: "Continue",
    fullscreen: "<p>The experiment runs in full screen.</p>",
    fullscreenLost: "<p>The experiment has left full screen mode.</p><p>Please click “Continue” to return to full screen.</p>",
    tooSmall: "<p>Your browser window is rather small; the pictures will be shown smaller.</p>" +
      "<p>If possible, please use a larger screen.</p><p>Press the space bar to continue.</p>",
    card: "<p>Please hold a card the size of a credit card (e.g. a bank card or ID card) against the screen " +
      "and drag the lower right corner of the rectangle until it is exactly as large as the card.</p>" +
      "<p>No card at hand: use a ruler and make the rectangle 8.56 cm wide.</p>",
    cardButton: "Click here when the rectangle has the correct size",
    distance: "<p>Please sit about <b>70 cm</b> (about an arm's length) from the screen for the whole experiment " +
      "and try to stay in that position.</p><p>Press the space bar to continue.</p>",
    up: "UP", down: "DOWN",
    welcome: (red, green) => "<p>INSTRUCTIONS:</p><p>You will see sequences of images.<br>One image will be a traffic light.</p>" +
      `<p>When you see a <b>RED</b> traffic light, press the <b>${red}</b> arrow key.<br>` +
      `When you see a <b>GREEN</b> traffic light, press the <b>${green}</b> arrow key.</p>` +
      "<p>Respond <b>as quickly and as accurately as possible</b>.</p>" +
      "<p>Please stay <b>focused and respond as accurately as possible</b> throughout the experiment. " +
      "Your data are only usable if you take the task seriously. We check the accuracy and response times of every data set.</p>" +
      "<p>Please stay in full screen mode and do not switch to other windows. Breaks are only possible during the scheduled breaks.</p>" +
      "<p class='notice'>IMPORTANT – the breaks are time-limited:<br>a short break of at most <u>1 minute</u> after every 5 blocks,<br>" +
      "a longer break of at most <u>3 minutes</u> after every 20 blocks.<br>A countdown shows the time left. " +
      "After that the experiment continues <u>automatically</u>.<br>If you want to continue earlier, simply press the <u>SPACE bar</u>.<br>Please stay at your computer during the breaks.</p>" +
      "<p>First, there are a few practice trials. Press SPACE to start the practice.</p>",
    practiceEnd: "<p>The practice is over.</p><p>The experiment starts now: 100 short blocks with regular breaks (about 50 minutes in total).</p>" +
      "<p class='notice'>Reminder: breaks last at most 1 minute, and at most 3 minutes after every 20 blocks. After that the experiment continues automatically. You can end any break earlier with the SPACE bar.</p>" +
      "<p>Please stay <b>focused</b> until the end and respond as quickly and as accurately as possible.</p><p>Press SPACE to begin.</p>",
    breakHead: (d, n, long) => `<p>${long ? "Longer break (at most 3 minutes)." : "Short break (at most 1 minute). A longer break (at most 3 minutes) follows every 20 blocks."}</p><p>You have completed part ${d} of ${n}.</p>`,
    breakLeft: "The experiment continues automatically in:",
    breakWait: (s) => `<p>You can continue with SPACE in ${s} seconds …</p>`,
    breakGo: "<p>When you are ready, simply press <b>SPACE</b> to end the break early.</p>",
    breakSoon: "<p class='notice'>Starting again soon! Please put your fingers on the arrow keys.</p>",
    breakStats: (acc, rt) => `<p>Correct: ${acc} %&nbsp;&nbsp;&nbsp;&nbsp;Mean response time: ${rt} ms</p>`,
    breakWarn: "<p class='warn'>You were less accurate in this part. Please pay close attention to the colour of the traffic light again.</p>",
    wrong: "Wrong!",
    recog: (n) => "<p>We are almost done with this experiment.</p>" +
      "<p>Unknown to you, 50% of all the sequences of images you have encountered were repeated again and again. " +
      `Specifically, there were some sequences that you have seen about ${n} times each.</p>` +
      "<p>In the next part, we would like to see whether you can explicitly identify the repeated sequences as such.</p>" +
      "<p>You will now see 10 sequences presented one after another. 50% of those you did see many times before; " +
      "the other 5 are completely new.</p>" +
      "<p>Please watch each sequence fully. After the sequence, press <b>Y</b> if you think you saw the sequence before " +
      "and <b>N</b> if you did not.</p>" +
      "<p>This task is time-unlimited, so you can take as long as you need to respond. If you are unsure, please guess.</p>" +
      "<p>Press the SPACE BAR to continue.</p>",
    demoEnd: "<h2>End of the demo</h2><p>This was a short demo version. No data were saved or sent.</p>" +
      "<p>You can close the window now.</p>",
    saving: "<p>Recognition test finished. Thank you very much!</p><p>Your data are being saved, please wait and do not close the window …</p>",
    savedOk: "<h2>Thank you for taking part!</h2><p>Your data have been transferred.</p>" +
      "<p><b>Please also download the data file as a backup and keep it until your participation has been credited:</b></p>",
    savedFail: (err, mail) => `<h2>Thank you for taking part!</h2><p>Unfortunately the data could not be saved automatically (${err}).</p>` +
      `<p>Please download the file and send it by e-mail to: ${mail}</p>`,
    download: "Download file", toSona: "Continue to SONA (credit)", closeWindow: "You can then close the window.",
    then: "Then (please be sure to click, to receive your credit):",
    experimenter: "the experimenter",
  },
};
let TXT = TXTS.de;

let design = null, IMAGES = {}, SCALE = 1, WANTED = 1, PX_PER_CM = null;
let SUBJ = null, SUBJ_SOURCE = "";   // SUBJ = trial list 1-52 (design.py subject number)
let PART = null;                     // participant number 1, 2, 3, ... (assignment service); lists repeat after 52
let TOKEN = "";                      // assignment session, confirmed after the full file is saved

async function assignSubject() {
  if (DEMO) { SUBJ = 1 + Math.floor(Math.random() * ONLINE.nLists); SUBJ_SOURCE = "demo"; return; }
  const s = parseInt(P.get("subj") || "", 10);
  if (s > 0) { SUBJ = s; PART = s; SUBJ_SOURCE = "url"; return; }
  // Refill of a list left incomplete by a dropout: list= and p= from the link (check_lists.py
  // prints these links). No DataPipe condition request, so the counter and its order stay intact.
  const L = parseInt(P.get("list") || "", 10), p = parseInt(P.get("p") || "", 10);
  if (L >= 1 && L <= ONLINE.nLists) { SUBJ = L; PART = p > 0 ? p : 1000 + L; SUBJ_SOURCE = "refill"; return; }
  if (UPLOAD && ONLINE.assignUrl) {
    // Gap-free assignment: lowest participant number not completed and not held by a session that
    // started within the last 2 h (a dropout's number goes to the next person after that).
    for (let attempt = 1; attempt <= 3 && !PART; attempt++) {
      try {
        const r = await fetch(`${ONLINE.assignUrl}?action=start&sona=${encodeURIComponent(SONA_ID)}`);
        const j = await r.json();
        if (j.participant > 0 && j.list >= 1 && j.list <= ONLINE.nLists) {
          PART = j.participant; SUBJ = j.list; TOKEN = j.token; SUBJ_SOURCE = "assign"; return;
        }
        SUBJ_SOURCE = "random (assignment error: " + (j.error || r.status) + ")";
      } catch (e) { SUBJ_SOURCE = "random (assignment unreachable)"; }
      await new Promise((res) => setTimeout(res, 1500 * attempt));
    }
  } else if (UPLOAD) {
    try {
      const r = await fetch("https://pipe.jspsych.org/api/condition/", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ experimentID: ONLINE.datapipeId }) });
      const j = await r.json();
      if (r.ok && typeof j.condition === "number") {
        PART = j.condition + 1; SUBJ = (j.condition % ONLINE.nLists) + 1; SUBJ_SOURCE = "datapipe"; return;
      }
      SUBJ_SOURCE = "random (datapipe error: " + (j.error || r.status) + ")";
    } catch (e) { SUBJ_SOURCE = "random (datapipe unreachable)"; }
  } else SUBJ_SOURCE = "random (no datapipe id)";
  SUBJ = 1 + Math.floor(Math.random() * ONLINE.nLists);
}

const pad = (n) => String(n).padStart(3, "0");
const stamp = () => {
  const d = new Date(), z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
};
const START_STAMP = stamp();
const fileBase = () => `${IS_TEST ? "TEST_" : ""}Img5_P${PART ? pad(PART) : "xxx"}_L${pad(SUBJ)}${FROM_SONA ? "_" + SONA_ID : ""}_${START_STAMP}`;

// ------------------------------------------------------------------ saving (DataPipe)

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function uploadToDataPipe(text, name, base64 = false) {
  let lastError = "";
  const url = base64 ? "https://pipe.jspsych.org/api/base64/" : "https://pipe.jspsych.org/api/data/";
  const payload = base64 ? toBase64(text) : text;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ experimentID: ONLINE.datapipeId, filename: name, data: payload }) });
      if (r.status === 201 || r.status === 202) return { ok: true };
      let j = {};
      try { j = await r.json(); } catch (e) { /* no JSON body */ }
      if (j.error === "FILE_EXISTS") return { ok: true };
      lastError = j.error || ("HTTP " + r.status);
      if (["DATA_COLLECTION_NOT_ACTIVE", "SESSION_LIMIT_REACHED", "INVALID_DATA",
        "MISSING_PARAMETER", "INVALID_EXPERIMENT_ID"].includes(j.error)) break;
    } catch (e) { lastError = String(e); }
    await new Promise((res) => setTimeout(res, 2000 * attempt));
  }
  return { ok: false, error: lastError };
}

// Part files (a backup at every break) are switched off: only completed sessions are kept, so a
// dropout leaves no files. Set SAVE_PARTS = true to upload them again.
const SAVE_PARTS = false;
let lastSavedIndex = -1, partNo = 0;
function savePart() {
  if (!UPLOAD || !SAVE_PARTS) return;
  const part = jsPsych.data.get().filterCustom((t) => t.trial_index > lastSavedIndex);
  if (!part.count()) return;
  lastSavedIndex = part.last(1).values()[0].trial_index;
  partNo += 1;
  const name = `${fileBase()}_part${String(partNo).padStart(2, "0")}.json`;
  uploadToDataPipe(part.json(), name, true).then((r) => { if (!r.ok) console.warn("part upload failed", name, r.error); });
}

let warnOnLeave = true;
window.addEventListener("beforeunload", (e) => { if (warnOnLeave && !IS_TEST) { e.preventDefault(); e.returnValue = ""; } });

class SavePlugin {
  constructor(jsPsych) { this.jsPsych = jsPsych; }
  async trial(el) {
    if (DEMO) {                                  // nothing is saved in the demo
      warnOnLeave = false;
      window.__DONE = true;
      el.innerHTML = `<div class="msg">${TXT.demoEnd}</div>`;
      await new Promise(() => {});
    }
    el.innerHTML = `<div class="msg">${TXT.saving}</div>`;
    const text = this.jsPsych.data.get().json();
    const name = `${fileBase()}_full.json`;
    window.__DATA_JSON = text;                     // for automated tests
    const res = UPLOAD ? await uploadToDataPipe(text, name) : { ok: false, error: AUTO ? "test run, not uploaded" : "no DataPipe id" };
    if (res.ok && TOKEN) {                         // number counts as used only once the data are saved
      for (let attempt = 1; attempt <= 3; attempt++) {
        try { const r = await fetch(`${ONLINE.assignUrl}?action=done&token=${encodeURIComponent(TOKEN)}`); if ((await r.json()).ok) break; }
        catch (e) { /* retry */ }
        await new Promise((r2) => setTimeout(r2, 1500 * attempt));
      }
    }
    warnOnLeave = false;
    const link = `<a class="jspsych-btn" id="dl" download="${name}" href="${URL.createObjectURL(new Blob([text], { type: "application/json" }))}">${TXT.download}</a>`;
    const credit = FROM_SONA && ONLINE.sonaCompletionUrl ? ONLINE.sonaCompletionUrl + encodeURIComponent(SONA_ID) : null;
    const creditHtml = credit ? `<p>${TXT.then}</p><p><a class="jspsych-btn" href="${credit}">${TXT.toSona}</a></p>` : `<p>${TXT.closeWindow}</p>`;
    el.innerHTML = `<div class="msg">` + (res.ok
      ? `${TXT.savedOk}<p>${link}</p>${creditHtml}`
      : `${TXT.savedFail(res.error, ONLINE.contact || TXT.experimenter)}<p>${link}</p>${creditHtml}`) + `</div>`;
    window.__DONE = true;
    await new Promise(() => {});                   // final page stays
  }
}
SavePlugin.info = { name: "img5-save", version: "1.0.0", parameters: {}, data: {} };

const jsPsych = initJsPsych({ on_finish: () => {} });

function message(html, extra = {}) {
  return Object.assign({ type: jsPsychHtmlKeyboardResponse, stimulus: `<div class="msg">${html}</div>`,
    choices: [" "], trial_duration: AUTO ? 50 : null }, extra);
}

// ------------------------------------------------------------------ layout scale and fullscreen

const G = () => design.Geom;
function fitScale() {           // largest scale that fits the window
  const g = G();
  const halfW = g.radius + g.phSize / 2;                          // 450
  const up = g.radius + g.phSize / 2 - g.offsetDown;              // 350 above the centre
  const down = g.offsetDown + g.phSize / 2;                       // 200 below the centre
  const W = window.innerWidth, H = window.innerHeight;
  return Math.min((W / 2 - MARGIN) / halfW, (H / 2 - MARGIN) / up, (H / 2 - MARGIN) / down);
}

const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
let refW = null, refH = null;
const windowShrunk = () => refH !== null && (window.innerHeight < refH - 2 || window.innerWidth < refW - 2);

function fullscreenTrial(html) {
  return { type: jsPsychFullscreen, fullscreen_mode: true, message: `<div class="msg">${html}</div>`,
    button_label: LANG === "de" ? "Weiter" : "Continue" };
}
function fullscreenGuard() {
  return { timeline: [fullscreenTrial(TXT.fullscreenLost)],
    conditional_function: () => !AUTO && (!isFullscreen() || windowShrunk()) };
}

// ------------------------------------------------------------------ trials

function seqTrial(T, mode, phase) {
  return {
    timeline: [fullscreenGuard(), {
      type: jsPsychImgSeq,
      trial_info: T,
      mode: mode,
      geom: design.Geom,
      timing: design.Timing,
      scale: () => SCALE,
      images: IMAGES,
      target_rotation: design.TargetRotation,
      red_key: design.RedKey === "down" ? "ArrowDown" : "ArrowUp",
      green_key: design.RedKey === "down" ? "ArrowUp" : "ArrowDown",
      text_wrong: TXT.wrong,
      auto: AUTO,
      data: { phase: phase || mode },
    }],
  };
}

const ACC_WARNING = 85;               // percent correct in the last part; below: the break asks for more care
function breakStats(done) {          // feedback for the main trials since the previous break
  const bpb = design.Timing.breakEvery;
  const L = jsPsych.data.get().filter({ phase: "main" }).values()
    .filter((t) => t.Block > (done - 1) * bpb && t.Block <= done * bpb);
  if (!L.length) return "";
  const ok = L.filter((t) => t.acc === 0);
  const acc = Math.round(100 * ok.length / L.length);
  const rt = ok.length ? Math.round(ok.reduce((a, t) => a + t.rt, 0) / ok.length) : 0;
  return TXT.breakStats(acc, rt) + (acc < ACC_WARNING ? TXT.breakWarn : "");
}
// Break limits (build 17, 2026-12-17; P001 had unlimited breaks and paused 32 min): every break
// ends automatically. Breaks after blocks 20, 40, 60, 80 last at most 3 min, all others at most
// 1 min. Space ends a break early, as before only after minBreakS. Saved per break row:
// break_no, break_long, break_max_s; on the Space row also break_timeout (1 = ended by the limit).
const BREAK_MAX_S = 60, LONG_BREAK_MAX_S = 180, LONG_BREAK_EVERY_BLOCKS = 20, BREAK_SOON_S = 10;
let breakEnd = 0, breakTimer = null;
function breakTick() {
  const left = Math.max(0, Math.ceil((breakEnd - performance.now()) / 1000));
  const cd = document.getElementById("cd"), soon = document.getElementById("cdsoon");
  if (cd) {
    cd.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    cd.classList.toggle("soon", left <= BREAK_SOON_S);
  }
  if (soon) soon.style.visibility = left <= BREAK_SOON_S ? "visible" : "hidden";
}
function breakTicks(on) {
  if (breakTimer) clearInterval(breakTimer);
  breakTimer = on ? setInterval(breakTick, 200) : null;
  if (on) breakTick();
}
function breakTrials(done, total, block) {
  const s = design.Timing.minBreakS;
  const long = block % LONG_BREAK_EVERY_BLOCKS === 0;
  const maxS = long ? LONG_BREAK_MAX_S : BREAK_MAX_S;
  const page = (tail) => () => `<div class="msg">${TXT.breakHead(done, total, long)}${breakStats(done)}` +
    `<p>${TXT.breakLeft}<br><span id="cd" class="countdown"></span></p>${tail}` +
    `<div id="cdsoon" style="visibility:hidden">${TXT.breakSoon}</div></div>`;
  const data = { break_no: done, break_long: long ? 1 : 0, break_max_s: maxS };
  return [
    message("", { stimulus: page(TXT.breakWait(s)), choices: "NO_KEYS", trial_duration: AUTO ? 50 : s * 1000, data,
      on_start: () => { breakEnd = performance.now() + (AUTO ? 100 : maxS * 1000); savePart(); },
      on_load: () => breakTicks(true), on_finish: () => breakTicks(false) }),
    message("", { stimulus: page(TXT.breakGo), data,
      trial_duration: () => Math.max(0, Math.round(breakEnd - performance.now())),
      on_load: () => breakTicks(true),
      on_finish: (d) => { breakTicks(false); d.break_timeout = d.response === null ? 1 : 0; } }),
  ];
}

function consentForm() {
  return {
    type: jsPsychSurveyHtmlForm,
    preamble: `<div class="msg">${TXT.consent(ONLINE.contact || TXT.experimenter)}</div>`,
    html: `<p><label><input type="checkbox" name="consent" value="1" required> ${TXT.consentCheck}</label></p>`,
    button_label: TXT.next,
    data: { consent: 1 },
  };
}

function infoForm() {
  const sel = (name, label, opts) => `<p><label>${label}<br><select name="${name}" required>` +
    `<option value=""></option>` + opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join("") + `</select></label></p>`;
  return {
    type: jsPsychSurveyHtmlForm,
    preamble: `<div class="msg">${TXT.info}</div>`,
    html: `<p><label>${TXT.age}<br><input name="age" type="number" min="18" max="99" required></label></p>` +
      sel("gender", TXT.gender, TXT.genderOpts) + sel("hand", TXT.hand, TXT.handOpts),
    button_label: TXT.next,
    on_finish: (d) => {
      jsPsych.data.addProperties({ age: parseInt(d.response.age, 10), gender: d.response.gender, hand: d.response.hand });
    },
  };
}

function buildTimeline() {
  const D = design, tm = D.Timing;
  const nB = D.Cfg.nBlocks, bpb = tm.breakEvery;
  const tl = [];

  if (AUTO || DEMO) jsPsych.data.addProperties({ age: 30, gender: "D", hand: "R" });   // demo: no form, nothing is saved
  else tl.push(consentForm(), infoForm());
  if (!AUTO) tl.push(fullscreenTrial(TXT.fullscreen));
  if (!AUTO) {
    tl.push({
      type: jsPsychVirtualChinrest, blindspot_reps: 0, resize_units: "none", item_init_size: 250,
      adjustment_prompt: `<div class="msg">${TXT.card}</div>`, adjustment_button_prompt: TXT.cardButton,
      on_finish: (d) => {
        const v = d.px2mm * 10;
        if (v >= CARD_PX_PER_CM_OK[0] && v <= CARD_PX_PER_CM_OK[1]) PX_PER_CM = v;
        d.card_ok = PX_PER_CM !== null ? 1 : 0;
      },
    });
    tl.push(message(TXT.distance));
  }
  tl.push({ type: jsPsychCallFunction, func: () => {
    refW = window.innerWidth; refH = window.innerHeight;
    WANTED = PX_PER_CM ? G().refCmPerPx * PX_PER_CM : 1;
    SCALE = Math.min(WANTED, fitScale());
    jsPsych.data.addProperties({ scale: SCALE, scale_wanted: WANTED, px_per_cm: PX_PER_CM,
      card_ok: PX_PER_CM ? 1 : 0, layout_shrunk: SCALE < WANTED ? 1 : 0, window_w: refW, window_h: refH,
      placeholder_cm: PX_PER_CM ? Math.round(G().phSize * SCALE / PX_PER_CM * 100) / 100 : null });
  } });
  tl.push({ timeline: [message(TXT.tooSmall)], conditional_function: () => SCALE < MIN_SCALE * WANTED });

  const red = D.RedKey === "down" ? TXT.down : TXT.up, green = D.RedKey === "down" ? TXT.up : TXT.down;
  tl.push(message(TXT.welcome(red, green)));
  (QUICK ? D.Practice.slice(0, 3) : D.Practice).forEach((T) => tl.push(seqTrial(T, "main", "practice")));
  tl.push(message(TXT.practiceEnd));

  let blocks = Array.from({ length: nB }, (_, i) => i + 1);
  if (QUICK) blocks = [1, 2, bpb, bpb + 1];
  blocks.forEach((b, i) => {
    let trials = D.Main.filter((T) => T.Block === b);
    if (QUICK) trials = trials.slice(0, 4);
    trials.forEach((T) => tl.push(seqTrial(T, "main")));
    if (i < blocks.length - 1 && b % bpb === 0) tl.push(...breakTrials(b / bpb, nB / bpb, b));
  });

  tl.push(message(TXT.recog(nB), { on_start: savePart }));
  (QUICK ? D.Recog.slice(0, 4) : D.Recog).forEach((T) => tl.push(seqTrial(T, "recog")));

  tl.push({ timeline: [{ type: jsPsychFullscreen, fullscreen_mode: false, delay_after: 0 }],
    conditional_function: isFullscreen });
  tl.push({ type: SavePlugin });
  return tl;
}

function addSessionInfo() {
  jsPsych.data.addProperties({ subj: SUBJ, participant: PART, subj_source: SUBJ_SOURCE, sona_id: FROM_SONA ? SONA_ID : "",
    test_run: IS_TEST ? 1 : 0, lang: LANG, quick: QUICK ? 1 : 0, auto: AUTO ? 1 : 0, start: START_STAMP,
    user_agent: navigator.userAgent, screen_w: screen.width, screen_h: screen.height, dpr: window.devicePixelRatio });
}

// Shift+Esc: save what exists so far (tests)
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && e.shiftKey) {
    if (!DEMO) jsPsych.data.get().localSave("json", `${fileBase()}.json`);
    jsPsych.abortExperiment(DEMO ? "Demo stopped." : "Aborted (Shift+Esc), data saved.");
  }
});

function loadImage(name) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => res(img));
    img.onerror = () => rej(new Error("image " + name));
    img.src = "images/" + encodeURIComponent(name);
  });
}

// First page: language (own layer, before jsPsych starts)
function chooseLanguage() {
  if (LANG) return Promise.resolve();
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;inset:0;z-index:1000;display:flex;align-items:center;" +
      "justify-content:center;text-align:center;background:rgb(100,100,100)";
    el.innerHTML = `<div class="msg"><p>Bitte wählen Sie die Sprache.<br>Please choose your language.</p>` +
      `<p><button class="jspsych-btn" data-l="de">Deutsch</button> &nbsp; ` +
      `<button class="jspsych-btn" data-l="en">English</button></p></div>`;
    document.body.appendChild(el);
    el.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      LANG = b.dataset.l; el.remove(); resolve();
    }));
  });
}

(async () => {
  if (isPhoneOrTablet()) {        // device-check.js: phones and tablets stop here; nothing assigned or saved
    document.body.innerHTML = `<div class="msg" style="margin:40px auto">${TXTS.de.mobile}<hr>${TXTS.en.mobile}</div>`;
    return;
  }
  if (AUTO && !LANG) LANG = "de";
  await chooseLanguage();
  TXT = TXTS[LANG];
  await assignSubject();
  addSessionInfo();
  const r = await fetch(`trials/S${pad(SUBJ)}.json?v=${window.STUDY_BUILD || ""}`);
  if (!r.ok) {
    document.body.innerHTML = `<p style="color:#ddd">No trial list for participant ${SUBJ} (trials/S${pad(SUBJ)}.json). ` +
      `Run: python design.py --export-web ${SUBJ}</p>`;
    return;
  }
  design = await r.json();
  const bg = design.Geom.bgColour;                 // the same grey on every page
  document.documentElement.style.background = document.body.style.background = `rgb(${bg},${bg},${bg})`;
  const names = design.Pool.concat(design.PracticeImages).map((n) => [n, n]).concat([["red", design.TargetRed], ["green", design.TargetGreen]]);
  try {
    const imgs = await Promise.all(names.map(([, file]) => loadImage(file)));
    names.forEach(([key], i) => { IMAGES[key] = imgs[i]; });
  } catch (e) {
    document.body.innerHTML = `<p style="color:#ddd">Could not load ${e.message}. Please reload the page.</p>`;
    return;
  }
  jsPsych.run(buildTimeline());
})();
