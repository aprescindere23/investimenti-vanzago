/**
 * Micro-Backend Gmail Live per Portale Investimenti Immobiliari
 * -------------------------------------------------------------
 * Deploy su https://script.google.com con l'account Gmail dedicato (es. aprescindere23@gmail.com).
 * 1. Imposta qui sotto una tua password/PIN segreto in API_SECRET.
 * 2. Clicca "Esegui deploy" -> "Nuovo deployment" -> Tipo: "App web"
 *    - Esegui come: Me
 *    - Chi ha accesso: Chiunque (tutte le chiamate sono comunque bloccate se manca API_SECRET!)
 * 3. Copia l'URL Web App (https://script.google.com/macros/s/.../exec) e incollalo
 *    nel pannello "⚙ Gmail Live" del tuo portale web insieme al tuo API_SECRET.
 */

const API_SECRET = 'CAMBIA_CON_IL_TUO_PIN_SEGRETO_2026';
const LABEL_NAME = 'Investimenti/Agenzie';
const MY_EMAIL = Session.getEffectiveUser().getEmail() || Session.getActiveUser().getEmail() || '';

function doGet(e) {
  return jsonOut({
    ok: true,
    service: 'Portale Investimenti — Gmail Bridge',
    hint: 'Usa POST text/plain con { token, action: "ping" | "send" | "reply" | "sync" }'
  });
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const req = JSON.parse(raw);

    if (!req.token || req.token !== API_SECRET || API_SECRET === 'CAMBIA_CON_IL_TUO_PIN_SEGRETO_2026') {
      return jsonOut({
        ok: false,
        error: API_SECRET === 'CAMBIA_CON_IL_TUO_PIN_SEGRETO_2026'
          ? 'Configura prima API_SECRET in Code.gs e rifai il deployment.'
          : 'PIN segreto non valido.'
      });
    }

    const action = req.action || 'ping';
    if (action === 'ping') {
      ensureLabel(LABEL_NAME);
      return jsonOut({ ok: true, email: MY_EMAIL, label: LABEL_NAME });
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

    return jsonOut({ ok: false, error: 'Azione non supportata: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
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

function handleSend(req) {
  const to = String(req.to || '').trim();
  const dealId = String(req.dealId || '').trim();
  let subject = String(req.subject || '').trim();
  const body = String(req.body || '').trim();

  if (!to || to.indexOf('@') === -1) {
    return { ok: false, error: 'Indirizzo email destinatario non valido.' };
  }
  if (!subject || !body) {
    return { ok: false, error: 'Oggetto e testo email sono obbligatori.' };
  }

  // Aggiunge tag riferimento discreto in fondo al testo per agganciare automaticamente il thread all'annuncio
  const tag = dealId ? ('[ID:' + dealId + ']') : '';
  const finalBody = (tag && body.indexOf(tag) === -1)
    ? (body + '\n\n--\nRif. scheda: ' + tag)
    : body;

  GmailApp.sendEmail(to, subject, finalBody);
  Utilities.sleep(1200);

  // Etichetta automaticamente il thread appena inviato in Investimenti/Agenzie
  const label = ensureLabel(LABEL_NAME);
  const q = 'in:sent to:' + to + (tag ? ' "' + tag + '"' : '');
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
    thread: threadObj
  };
}

function handleReply(req) {
  const threadId = String(req.threadId || '').trim();
  const body = String(req.body || '').trim();
  if (!threadId || !body) {
    return { ok: false, error: 'threadId e testo risposta sono obbligatori.' };
  }
  const thread = GmailApp.getThreadById(threadId);
  if (!thread) {
    return { ok: false, error: 'Thread Gmail non trovato: ' + threadId };
  }
  const label = ensureLabel(LABEL_NAME);
  thread.reply(body);
  thread.addLabel(label);
  Utilities.sleep(800);
  return {
    ok: true,
    thread: serializeThread(GmailApp.getThreadById(threadId))
  };
}

function handleSync(req) {
  const deals = Array.isArray(req.deals) ? req.deals : [];
  const label = ensureLabel(LABEL_NAME);

  // Recupera tutti i thread etichettati Investimenti/Agenzie + eventuali risposte recenti da agenzie conosciute
  const threadMap = {};
  const labeled = label.getThreads(0, 60);
  labeled.forEach(function (t) { threadMap[t.getId()] = t; });

  // Cerca anche thread non ancora etichettati che contengano [ID:...] o indirizzi email delle agenzie in elenco
  const tagged = GmailApp.search('"[ID:" newer_than:180d', 0, 40);
  tagged.forEach(function (t) {
    threadMap[t.getId()] = t;
    t.addLabel(label);
  });

  const emailsToCheck = deals
    .map(function (d) { return String(d.agencyEmail || '').trim().toLowerCase(); })
    .filter(function (em, i, arr) { return em && em.indexOf('@') > 0 && arr.indexOf(em) === i; });

  if (emailsToCheck.length > 0) {
    const emailQuery = '(' + emailsToCheck.map(function (em) { return 'from:' + em + ' OR to:' + em; }).join(' OR ') + ') newer_than:90d';
    const extra = GmailApp.search(emailQuery, 0, 40);
    extra.forEach(function (t) {
      threadMap[t.getId()] = t;
      t.addLabel(label);
    });
  }

  const allSerialized = Object.keys(threadMap).map(function (id) {
    return serializeThread(threadMap[id]);
  });

  // Associa i thread ai rispettivi dealId
  const byDeal = {};
  deals.forEach(function (d) { byDeal[d.dealId] = []; });
  const unmatched = [];

  allSerialized.forEach(function (th) {
    const fullHaystack = (th.subject + '\n' + th.messages.map(function (m) { return m.body; }).join('\n')).toLowerCase();
    const participants = th.messages.map(function (m) { return (m.from + ' ' + m.to).toLowerCase(); }).join(' ');

    // 1. Match esatto tramite [ID:dealId]
    let matchedDealId = null;
    for (let i = 0; i < deals.length; i++) {
      const idTag = ('[id:' + String(deals[i].dealId || '').toLowerCase() + ']');
      if (deals[i].dealId && fullHaystack.indexOf(idTag) !== -1) {
        matchedDealId = deals[i].dealId;
        break;
      }
    }

    // 2. Fallback: match per riferimento agenzia o indirizzo/via nel soggetto o corpo + email agenzia
    if (!matchedDealId) {
      for (let i = 0; i < deals.length; i++) {
        const d = deals[i];
        const em = String(d.agencyEmail || '').trim().toLowerCase();
        const ref = String(d.agencyRef || '').trim().toLowerCase();
        const streetKey = extractStreetKey(d.title);
        if (ref && ref.length >= 4 && fullHaystack.indexOf(ref) !== -1) {
          matchedDealId = d.dealId;
          break;
        }
        if (streetKey && fullHaystack.indexOf(streetKey) !== -1 && (!em || participants.indexOf(em) !== -1)) {
          matchedDealId = d.dealId;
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

  // Ordina ogni elenco per data ultimo messaggio decrescente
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

  return {
    ok: true,
    syncedAt: new Date().toISOString(),
    account: MY_EMAIL,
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
  const myLower = MY_EMAIL.toLowerCase();
  let agencyReplyCount = 0;

  const serializedMsgs = msgs.map(function (m) {
    const from = m.getFrom() || '';
    const to = m.getTo() || '';
    const isMe = myLower ? (from.toLowerCase().indexOf(myLower) !== -1) : false;
    if (!isMe) agencyReplyCount++;
    const rawBody = (m.getPlainBody() || '').replace(/\r/g, '');
    // Pulisce citazioni eccessive mantenendo il testo leggibile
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
