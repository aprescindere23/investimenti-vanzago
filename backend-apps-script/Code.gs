/**
 * Micro-Backend Gmail Live (HARDENED) per Portale Investimenti Immobiliari
 * ------------------------------------------------------------------------
 * Misure di sicurezza attive lato server (Google Apps Script):
 * 1. API_SECRET obbligatoriamente >= 16 caratteri (confronto constant-time).
 * 2. Blocco anti brute-force: 5 tentativi errati -> blocco 15 minuti + email di avviso a te.
 * 3. Limite giornaliero invii: max 15 email/giorno (anti-abuso / anti-spam).
 * 4. Isolamento stretto in lettura (sync): legge SOLO thread con etichetta
 *    `Investimenti/Agenzie` o tag `[ID:<slug>]` — MAI il resto della tua Gmail
 *    e MAI indirizzi arbitrari passati dal browser.
 * 5. Isolamento stretto in risposta (reply): consente risposte SOLO dentro
 *    thread gia' etichettati `Investimenti/Agenzie`.
 * 6. Validazione rigorosa destinatario (1 solo indirizzo, no injection), lunghezza
 *    testo/oggetto, e nessun dato sensibile esposto in GET.
 *
 * Come attivare / aggiornare su https://script.google.com:
 * 1. Sostituisci API_SECRET qui sotto con una password casuale >= 16 caratteri
 *    (puoi generarla con 1 click dentro "⚙ Configura Gmail Live" sul portale).
 * 2. Salva -> Esegui deploy -> Gestisci deployment -> Modifica (matita) ->
 *    Versione: "Nuova versione" -> Esegui deploy.
 */

const API_SECRET = 'CAMBIA_CON_PASSWORD_CASUALE_ALMENO_16_CARATTERI';
const LABEL_NAME = 'Investimenti/Agenzie';
const MAX_DAILY_SENDS = 15;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 900; // 15 minuti
const MIN_SECRET_LEN = 16;

function getOwnerEmail() {
  return Session.getEffectiveUser().getEmail() || Session.getActiveUser().getEmail() || '';
}

function getConfiguredSecret() {
  const propSecret = PropertiesService.getScriptProperties().getProperty('API_SECRET');
  return String(propSecret || API_SECRET || '').trim();
}

function isPlaceholderOrWeakSecret(secret) {
  if (!secret || secret.length < MIN_SECRET_LEN) return true;
  if (secret.indexOf('CAMBIA_CON_') === 0) return true;
  return false;
}

function safeEqual(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  const len = Math.max(sa.length, sb.length);
  let diff = sa.length ^ sb.length;
  for (let i = 0; i < len; i++) {
    diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function doGet() {
  // Risposta minima senza esporre account, etichette o dettagli interni
  return jsonOut({ ok: true, status: 'ready' });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return jsonOut({ ok: false, error: 'Richiesta gia\' in elaborazione, riprova tra qualche secondo.' });
  }

  try {
    const cache = CacheService.getScriptCache();
    if (cache.get('auth_locked') === '1') {
      return jsonOut({
        ok: false,
        error: 'Troppi tentativi con PIN errato. Accesso temporaneamente bloccato per 15 minuti per sicurezza.'
      });
    }

    const secret = getConfiguredSecret();
    if (isPlaceholderOrWeakSecret(secret)) {
      return jsonOut({
        ok: false,
        error: 'Sicurezza: imposta in Code.gs una password API_SECRET casuale di almeno ' + MIN_SECRET_LEN + ' caratteri e pubblica una Nuova versione.'
      });
    }

    const raw = (e && e.postData && e.postData.contents) ? String(e.postData.contents) : '{}';
    if (raw.length > 50000) {
      return jsonOut({ ok: false, error: 'Payload troppo grande.' });
    }

    let req;
    try {
      req = JSON.parse(raw);
    } catch (parseErr) {
      return jsonOut({ ok: false, error: 'JSON non valido.' });
    }

    if (!req || typeof req.token !== 'string' || !safeEqual(req.token.trim(), secret)) {
      registerFailedAuth(cache);
      return jsonOut({ ok: false, error: 'Password / PIN segreto non valido.' });
    }

    // Autenticazione riuscita: azzera contatore errori
    cache.remove('auth_fails');

    const action = String(req.action || 'ping');
    if (action === 'ping') {
      ensureLabel(LABEL_NAME);
      const quota = getDailyQuotaStatus();
      return jsonOut({
        ok: true,
        email: getOwnerEmail(),
        label: LABEL_NAME,
        hardened: true,
        dailyUsed: quota.used,
        dailyLimit: quota.limit,
        dailyRemaining: quota.remaining
      });
    }

    if (action === 'send') {
      return jsonOut(handleSend(req));
    }

    if (action === 'reply') {
      return jsonOut(handleReply(req));
    }

    if (action === 'sync') {
      return jsonOut(handleSync(req));
    }

    return jsonOut({ ok: false, error: 'Azione non supportata.' });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

function registerFailedAuth(cache) {
  const prev = parseInt(cache.get('auth_fails') || '0', 10) || 0;
  const next = prev + 1;
  cache.put('auth_fails', String(next), LOCKOUT_SECONDS);
  if (next >= MAX_FAILED_ATTEMPTS) {
    cache.put('auth_locked', '1', LOCKOUT_SECONDS);
    // Invia 1 email di avviso sicurezza al proprietario (max 1 ogni 15 min)
    if (!cache.get('auth_alert_sent')) {
      cache.put('auth_alert_sent', '1', LOCKOUT_SECONDS);
      const owner = getOwnerEmail();
      if (owner) {
        try {
          GmailApp.sendEmail(
            owner,
            '[Sicurezza Portale Investimenti] Blocco temporaneo dopo ' + next + ' PIN errati',
            'Il tuo bridge Gmail Live (Google Apps Script) ha rilevato ' + next +
            ' tentativi consecutivi con API_SECRET errato ed ha attivato un blocco automatico di 15 minuti.\n\n' +
            'Se non sei stato tu, cambia API_SECRET in script.google.com e pubblica una nuova versione (o revoca il deployment).'
          );
        } catch (ignored) {}
      }
    }
  }
}

function getTodayKey() {
  return 'sends_' + Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd');
}

function getDailyQuotaStatus() {
  const props = PropertiesService.getScriptProperties();
  const key = getTodayKey();
  const used = parseInt(props.getProperty(key) || '0', 10) || 0;
  return {
    key: key,
    used: used,
    limit: MAX_DAILY_SENDS,
    remaining: Math.max(0, MAX_DAILY_SENDS - used)
  };
}

function consumeDailyQuota() {
  const props = PropertiesService.getScriptProperties();
  const q = getDailyQuotaStatus();
  if (q.used >= q.limit) {
    throw new Error('Limite sicurezza raggiunto: massimo ' + q.limit + ' email inviabili al giorno.');
  }
  props.setProperty(q.key, String(q.used + 1));
  return {
    used: q.used + 1,
    limit: q.limit,
    remaining: Math.max(0, q.limit - (q.used + 1))
  };
}

function ensureLabel(name) {
  let label = GmailApp.getUserLabelByName(name);
  if (!label) {
    const parts = name.split('/');
    if (parts.length > 1 && !GmailApp.getUserLabelByName(parts[0])) {
      GmailApp.createLabel(parts[0]);
    }
    label = GmailApp.createLabel(name);
  }
  return label;
}

function isValidSingleEmail(addr) {
  if (!addr || addr.length > 150) return false;
  if (/[\r\n,;<>]/.test(addr)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr);
}

function isValidDealId(id) {
  return /^[a-z0-9-]{3,50}$/.test(id);
}

function handleSend(req) {
  const to = String(req.to || '').trim();
  const dealId = String(req.dealId || '').trim().toLowerCase();
  const subject = String(req.subject || '').replace(/[\r\n]+/g, ' ').trim();
  const body = String(req.body || '').trim();

  if (!isValidSingleEmail(to)) {
    return { ok: false, error: 'Indirizzo email destinatario non valido (consentito 1 solo destinatario).' };
  }
  if (!isValidDealId(dealId)) {
    return { ok: false, error: 'Identificativo annuncio (dealId) mancante o non valido.' };
  }
  if (!subject || subject.length > 180) {
    return { ok: false, error: 'Oggetto obbligatorio (max 180 caratteri).' };
  }
  if (!body || body.length > 4000) {
    return { ok: false, error: 'Testo email obbligatorio (max 4000 caratteri).' };
  }

  const quota = consumeDailyQuota();

  // Aggiunge tag riferimento [ID:dealId] per aggancio univoco e sicuro del thread
  const tag = '[ID:' + dealId + ']';
  const finalBody = body.indexOf(tag) === -1
    ? (body + '\n\n--\nRif. scheda: ' + tag)
    : body;

  GmailApp.sendEmail(to, subject, finalBody);
  Utilities.sleep(1200);

  const label = ensureLabel(LABEL_NAME);
  const q = 'in:sent to:' + to + ' "' + tag + '"';
  const threads = GmailApp.search(q, 0, 3);
  let threadObj = null;
  if (threads.length > 0) {
    threads[0].addLabel(label);
    threadObj = serializeThread(threads[0]);
  }

  return {
    ok: true,
    sentTo: to,
    dealId: dealId,
    dailyUsed: quota.used,
    dailyLimit: quota.limit,
    dailyRemaining: quota.remaining,
    thread: threadObj
  };
}

function threadHasLabel(thread, labelName) {
  const labels = thread.getLabels();
  for (let i = 0; i < labels.length; i++) {
    if (labels[i].getName() === labelName) return true;
  }
  return false;
}

function handleReply(req) {
  const threadId = String(req.threadId || '').trim();
  const body = String(req.body || '').trim();
  if (!threadId || !/^[a-zA-Z0-9_-]{6,64}$/.test(threadId)) {
    return { ok: false, error: 'threadId non valido.' };
  }
  if (!body || body.length > 4000) {
    return { ok: false, error: 'Testo risposta obbligatorio (max 4000 caratteri).' };
  }

  const thread = GmailApp.getThreadById(threadId);
  if (!thread) {
    return { ok: false, error: 'Thread Gmail non trovato.' };
  }

  // SICUREZZA: consente risposte SOLO su thread gia' appartenenti a Investimenti/Agenzie
  if (!threadHasLabel(thread, LABEL_NAME)) {
    return {
      ok: false,
      error: 'Sicurezza: impossibile rispondere a un thread fuori dall\'etichetta ' + LABEL_NAME + '.'
    };
  }

  const quota = consumeDailyQuota();
  thread.reply(body);
  Utilities.sleep(800);

  return {
    ok: true,
    dailyUsed: quota.used,
    dailyLimit: quota.limit,
    dailyRemaining: quota.remaining,
    thread: serializeThread(GmailApp.getThreadById(threadId))
  };
}

function handleSync(req) {
  const deals = Array.isArray(req.deals) ? req.deals.slice(0, 80) : [];
  const label = ensureLabel(LABEL_NAME);

  // SICUREZZA: lettura strettamente confinata a:
  // 1) Thread gia' etichettati Investimenti/Agenzie
  // 2) Thread contenenti il tag esatto "[ID:" (generato dal portale) negli ultimi 180 gg
  // Nessuna ricerca arbitraria su indirizzi email forniti dal client!
  const threadMap = {};
  const labeled = label.getThreads(0, 60);
  labeled.forEach(function (t) { threadMap[t.getId()] = t; });

  const tagged = GmailApp.search('"[ID:" newer_than:180d', 0, 40);
  tagged.forEach(function (t) {
    threadMap[t.getId()] = t;
    t.addLabel(label);
  });

  const allSerialized = Object.keys(threadMap).map(function (id) {
    return serializeThread(threadMap[id]);
  });

  const byDeal = {};
  deals.forEach(function (d) {
    if (d && d.dealId) byDeal[String(d.dealId)] = [];
  });
  const unmatched = [];

  allSerialized.forEach(function (th) {
    const fullHaystack = (th.subject + '\n' + th.messages.map(function (m) { return m.body; }).join('\n')).toLowerCase();
    const participants = th.messages.map(function (m) { return (m.from + ' ' + m.to).toLowerCase(); }).join(' ');

    // 1. Match esatto tramite [ID:dealId]
    let matchedDealId = null;
    for (let i = 0; i < deals.length; i++) {
      const id = String((deals[i] && deals[i].dealId) || '').toLowerCase();
      if (id && fullHaystack.indexOf('[id:' + id + ']') !== -1) {
        matchedDealId = String(deals[i].dealId);
        break;
      }
    }

    // 2. Fallback solo tra i thread GIA' dentro Investimenti/Agenzie
    if (!matchedDealId) {
      for (let i = 0; i < deals.length; i++) {
        const d = deals[i] || {};
        const em = String(d.agencyEmail || '').trim().toLowerCase();
        const ref = String(d.agencyRef || '').trim().toLowerCase();
        const streetKey = extractStreetKey(d.title);
        if (ref && ref.length >= 4 && fullHaystack.indexOf(ref) !== -1) {
          matchedDealId = String(d.dealId);
          break;
        }
        if (streetKey && fullHaystack.indexOf(streetKey) !== -1 && (!em || participants.indexOf(em) !== -1)) {
          matchedDealId = String(d.dealId);
          break;
        }
      }
    }

    if (matchedDealId && byDeal[matchedDealId]) {
      byDeal[matchedDealId].push(th);
    } else {
      unmatched.push(th);
    }
  });

  Object.keys(byDeal).forEach(function (k) {
    byDeal[k].sort(function (a, b) { return b.lastDateMs - a.lastDateMs; });
  });

  let totalReplies = 0;
  let awaitingUser = 0;
  Object.keys(byDeal).forEach(function (k) {
    byDeal[k].forEach(function (th) {
      if (th.agencyReplyCount > 0) totalReplies++;
      if (th.hasNewAgencyReply) awaitingUser++;
    });
  });

  const quota = getDailyQuotaStatus();

  return {
    ok: true,
    hardened: true,
    syncedAt: new Date().toISOString(),
    account: getOwnerEmail(),
    dailyUsed: quota.used,
    dailyLimit: quota.limit,
    dailyRemaining: quota.remaining,
    totalThreads: allSerialized.length,
    totalReplies: totalReplies,
    awaitingUser: awaitingUser,
    byDeal: byDeal,
    unmatched: unmatched
  };
}

function extractStreetKey(title) {
  const t = String(title || '').toLowerCase();
  const parts = t.split('—');
  const raw = (parts.length > 1 ? parts[1] : t).replace(/\(.*?\)/g, '').trim();
  return raw.length >= 6 ? raw.slice(0, 18) : '';
}

function serializeThread(thread) {
  const msgs = thread.getMessages();
  const myLower = getOwnerEmail().toLowerCase();
  let agencyReplyCount = 0;

  const serializedMsgs = msgs.map(function (m) {
    const from = m.getFrom() || '';
    const to = m.getTo() || '';
    const isMe = myLower ? (from.toLowerCase().indexOf(myLower) !== -1) : false;
    if (!isMe) agencyReplyCount++;
    const rawBody = (m.getPlainBody() || '').replace(/\r/g, '');
    const cleanBody = rawBody.split(/\nIl giorno .* ha scritto:|\nOn .* wrote:|\n-----\s*Original Message/i)[0].trim();
    const atts = m.getAttachments().map(function (a) { return a.getName(); });
    return {
      id: m.getId(),
      from: from,
      to: to,
      isMe: isMe,
      dateIso: m.getDate().toISOString(),
      dateLabel: Utilities.formatDate(m.getDate(), 'Europe/Rome', 'dd/MM/yyyy HH:mm'),
      body: (cleanBody || rawBody).slice(0, 2500),
      attachments: atts
    };
  });

  const last = serializedMsgs[serializedMsgs.length - 1];
  const lastDate = thread.getLastMessageDate();

  return {
    threadId: thread.getId(),
    subject: thread.getFirstMessageSubject(),
    messageCount: serializedMsgs.length,
    agencyReplyCount: agencyReplyCount,
    hasUnread: thread.isUnread(),
    hasNewAgencyReply: last ? !last.isMe : false,
    lastDateIso: lastDate.toISOString(),
    lastDateMs: lastDate.getTime(),
    lastDateLabel: Utilities.formatDate(lastDate, 'Europe/Rome', 'dd/MM/yyyy HH:mm'),
    gmailUrl: 'https://mail.google.com/mail/u/0/#all/' + thread.getId(),
    messages: serializedMsgs
  };
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
