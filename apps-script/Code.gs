// Year-End Party photo upload receiver (Google Apps Script).
// Runs on Google's servers, so it works even when the organizer's laptop is off.
// Saves photos into the Google Drive folder set in FOLDER_ID.
//
// Setup: see README.md, section "Google Apps Script option".

const FOLDER_ID = "PASTE_GOOGLE_DRIVE_FOLDER_ID_HERE";
const MAX_FILES = 10;
const MAX_BYTES = 20 * 1024 * 1024; // 20 MB per photo

const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".heic": "image/heic",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function extOf(name) {
  const i = String(name || "").lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
}

// Body is JSON: { photos: [ { name: "IMG_1.jpg", data: "<base64>" }, ... ] }
// The page sends it as text/plain so the browser needs no CORS preflight.
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const photos = body.photos || [];

    if (photos.length === 0) return jsonOut({ error: "No photos received." });
    if (photos.length > MAX_FILES) {
      return jsonOut({ error: `You can upload at most ${MAX_FILES} photos at once.` });
    }

    // Validate everything first so a bad file doesn't leave a partial upload.
    const items = photos.map(p => {
      const ext = extOf(p.name);
      if (!MIME_BY_EXT[ext]) {
        throw new Error(`'${p.name}' is not a supported image type.`);
      }
      const bytes = Utilities.base64Decode(p.data);
      if (bytes.length > MAX_BYTES) {
        throw new Error(`'${p.name}' is larger than 20 MB.`);
      }
      return { ext, bytes };
    });

    const folder = DriveApp.getFolderById(FOLDER_ID);
    const stamp = Utilities.formatDate(new Date(), "Asia/Manila", "yyyyMMdd-HHmmss");
    const saved = items.map(item => {
      const name = `${stamp}_${Utilities.getUuid().slice(0, 8)}${item.ext}`;
      folder.createFile(Utilities.newBlob(item.bytes, MIME_BY_EXT[item.ext], name));
      return name;
    });

    return jsonOut({ saved });
  } catch (err) {
    return jsonOut({ error: err.message });
  }
}
