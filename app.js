const SUPABASE_URL = "https://comoqqyrpfqyeofqtwdx.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_YWFChgUuJj8mR4YPCroEUA_T6NRtmFq";

// Remember whether this page was opened from a Supabase email-link callback.
// Supabase PKCE links must be completed in the same browser that requested them.
const DONOR_AUTH_CALLBACK_PRESENT = new URLSearchParams(window.location.search).has("code");

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    flowType: "pkce",
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true
  }
});


// Restore an existing donor email-link session after returning from the email app.
restoreDonorSession();

// SEARCH VERIFIED AND PUBLICLY OPTED-IN DONORS
async function searchDonors(){

 const blood = document.getElementById("blood").value;
 const city = document.getElementById("city").value.trim();
 const results = document.getElementById("results");
 const searchButton = document.getElementById("searchButton");

 results.innerHTML = "<p class='notice'>Searching donors...</p>";
 searchButton.disabled = true;
 searchButton.textContent = "Searching...";

 try {

  // Public searches use the restricted view, never the private donors table.
  let query = db
   .from("public_donor_search")
   .select("blood_group, city");

  if(blood){
   query = query.eq("blood_group", blood);
  }

  if(city){
   query = query.ilike("city", `%${city}%`);
  }

  // Keep public search responses lightweight and bounded.
  const { data, error } = await query
   .order("city", { ascending: true })
   .limit(100);

  if(error) throw error;

  if(data && data.length > 0){

   results.innerHTML = "";
   const summary = document.createElement("p");
   summary.className = "notice";
   summary.textContent = data.length + " verified donor record(s) shown (maximum 100 per search).";
   results.appendChild(summary);

data.forEach((d) => {
  const card = document.createElement("div");
  card.className = "card";

  const blood = document.createElement("div");
  blood.className = "blood";
  blood.textContent = d.blood_group || "";
  card.appendChild(blood);

  const heading = document.createElement("h3");
  heading.textContent = "Verified Donor";
  card.appendChild(heading);

  const city = document.createElement("p");
  city.textContent = "📍 " + (d.city || "");
  card.appendChild(city);

  results.appendChild(card);
});

  }else{

   results.innerHTML =
    "<p class='notice'>No verified donors found for this search.</p>";

  }

 } catch(error) {

  console.error("Search error:", error);

  results.textContent =
   "Unable to search right now. Please check your connection and try again.";

 } finally {
  searchButton.disabled = false;
  searchButton.textContent = "🔍 Search Donors";
 }
}


// Clear public donor search
function clearSearch(){
 document.getElementById("blood").value = "";
 document.getElementById("city").value = "";
 document.getElementById("results").innerHTML = "<p class='notice'>Select a blood group or enter a city, then tap Search Donors.</p>";
}

// DONOR EMAIL MAGIC-LINK AUTHENTICATION (DEFAULT SUPABASE EMAIL SERVICE)
let donorOtpVerified = false;
let verifiedDonorEmail = "";

function clearDonorSignIn(messageText) {
  donorOtpVerified = false;
  verifiedDonorEmail = "";
  const emailInput = document.getElementById("donorEmail");
  const message = document.getElementById("donorAuthMessage");
  if (emailInput) emailInput.readOnly = false;
  if (message && messageText) message.textContent = messageText;
}

function setDonorSignedIn(user) {
  if (!user || !user.email || !document.getElementById("donorEmail")) return;
  if (!user.email_confirmed_at && !user.confirmed_at) {
    clearDonorSignIn("Your email is not verified yet. Please open the secure sign-in link sent to your email in this same browser.");
    return;
  }
  donorOtpVerified = true;
  verifiedDonorEmail = user.email.toLowerCase();
  const emailInput = document.getElementById("donorEmail");
  const message = document.getElementById("donorAuthMessage");
  emailInput.value = verifiedDonorEmail;
  emailInput.readOnly = true;
  if (message) message.textContent = "Email verified successfully. You can now submit donor registration.";
}

async function syncDonorSession(user) {
  if (!user || !user.email || !document.getElementById("donorEmail")) {
    clearDonorSignIn();
    return;
  }
  setDonorSignedIn(user);
}

async function sendDonorSignInLink() {
  const email = document.getElementById("donorEmail").value.trim().toLowerCase();
  const message = document.getElementById("donorAuthMessage");
  const button = document.getElementById("sendDonorOtpButton");

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    message.textContent = "Enter a valid email address first.";
    return;
  }

  button.disabled = true;
  message.textContent = "Sending secure sign-in link...";
  try {
    const { error: signOutError } = await db.auth.signOut();
    if (signOutError) throw signOutError;

    const redirectTo = window.location.href.split("?")[0].split("#")[0];
    const { error } = await db.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: redirectTo
      }
    });
    if (error) throw error;

    clearDonorSignIn();
    message.textContent = "A secure sign-in link has been sent. Open it in this same browser to verify your email.";
  } catch (error) {
    console.error("Donor sign-in link error:", error);
    message.textContent = error.message || "Could not send the sign-in link. Please try again later.";
  } finally {
    button.disabled = false;
  }
}

async function checkDonorSession() {
  const message = document.getElementById("donorAuthMessage");
  const button = document.getElementById("checkDonorSessionButton");
  if (button) button.disabled = true;
  if (message) message.textContent = "Checking your secure email session...";
  try {
    const { data, error } = await db.auth.getUser();
    if (error) throw error;
    const user = data && data.user;
    const enteredEmail = document.getElementById("donorEmail").value.trim().toLowerCase();
    if (!user || !user.email || user.email.toLowerCase() !== enteredEmail) {
      clearDonorSignIn("No active verified session found for this email. Please use Send Secure Sign-in Link.");
      return;
    }
    if (!user.email_confirmed_at && !user.confirmed_at) {
      clearDonorSignIn("This email is not verified yet. Please open the secure sign-in link in this same browser.");
      return;
    }
    setDonorSignedIn(user);
    if (message) message.textContent = "Session check successful: your email is verified and your secure session is active.";
  } catch (error) {
    console.error("Donor session check failed:", error);
    clearDonorSignIn("Session check failed or expired. Please use Send Secure Sign-in Link again after the email limit resets.");
  } finally {
    if (button) button.disabled = false;
  }
}

async function restoreDonorSession() {
  const message = document.getElementById("donorAuthMessage");
  try {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;

    if (data.session && data.session.user) {
      await syncDonorSession(data.session.user);
      return;
    }

    if (DONOR_AUTH_CALLBACK_PRESENT && message) {
      message.textContent = "The email link opened, but verification could not be completed in this browser. Please return to the same browser where you requested the link, open Register there, and use a fresh link after the email limit resets. Do not share the email link with anyone.";
    }
  } catch (error) {
    console.error("Could not restore donor session:", error);
    if (message) {
      const detail = error && error.message ? error.message : "Unknown session error";
      message.textContent = "Email verification could not be completed: " + detail + ". Please open the link in the same browser where you requested it.";
    }
  }
}

db.auth.onAuthStateChange((event, session) => {
  if (session && session.user) {
    // Run the role check after the auth callback returns to avoid holding the auth lock.
    setTimeout(() => syncDonorSession(session.user), 0);
  } else if (event === "SIGNED_OUT") {
    clearDonorSignIn("You are signed out. Sign in with your donor email to continue.");
  }
});

// REGISTER DONOR - REQUIRES VERIFIED EMAIL MAGIC LINK
async function registerDonor(event) {
  event.preventDefault();

  const email = document.getElementById("donorEmail").value.trim().toLowerCase();
  const message = document.getElementById("donorAuthMessage");
  const button = event.submitter || document.querySelector("#donorForm button[type=\"submit\"]");

  if (!button) {
    message.textContent = "The registration form could not be submitted. Please refresh the page and try again.";
    return;
  }

  if (!donorOtpVerified || email !== verifiedDonorEmail) {
    message.textContent = "Please open the secure sign-in link sent to your email in this same browser before registering.";
    return;
  }

  button.disabled = true;
  button.textContent = "Registering...";
  message.textContent = "Submitting your registration securely...";
  message.setAttribute("role", "status");

  try {
    const { data: userData, error: userError } = await db.auth.getUser();
    if (userError || !userData.user || userData.user.email.toLowerCase() !== verifiedDonorEmail) {
      throw new Error("Your verified donor session has expired. Please request a new sign-in link.");
    }
    if (!userData.user.email_confirmed_at && !userData.user.confirmed_at) {
      throw new Error("Your email is not verified. Please open the secure sign-in link before registering.");
    }

    const { data: adminStatus, error: adminCheckError } = await db.rpc("is_life_drop_admin");
    if (adminCheckError) throw new Error("Could not confirm donor account permissions. Please try again.");
    if (adminStatus === true) throw new Error("Please sign out of the administrator account and use a separate donor email.");

    // Prevent the same signed-in account from creating multiple donor records.
    const { data: existingDonor, error: existingDonorError } = await db
      .from("donors")
      .select("id")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();

    if (existingDonorError) {
      throw new Error("Could not check whether this email already has a donor registration. Please try again.");
    }
    if (existingDonor) {
      throw new Error("A donor registration already exists for this verified email. Please contact the LIFE DROP administrator if you need to update it.");
    }

    const donor = {
      full_name: document.getElementById("name").value.trim(),
      blood_group: document.getElementById("group").value,
      city: document.getElementById("regcity").value.trim(),
      mobile: document.getElementById("mobile").value.trim(),
      email: verifiedDonorEmail,
      auth_user_id: userData.user.id,
      consent: document.getElementById("consent").checked,
      public_search_consent: document.getElementById("publicSearchConsent").checked,
      is_verified: false,
      is_rejected: false
    };

    const { error } = await db.from("donors").insert([donor]);
    if (error) {
      if (error.code === "23505") {
        throw new Error("A donor registration already exists for this verified email. Please contact the LIFE DROP administrator if you need to update it.");
      }
      throw error;
    }

    document.getElementById("donorForm").reset();
    document.getElementById("donorEmail").readOnly = false;
    donorOtpVerified = false;
    verifiedDonorEmail = "";
    message.textContent = "Registration successful! Your details have been submitted for administrator review. Request a new secure sign-in link if you need to register another donor record.";
    message.setAttribute("role", "status");
  } catch (error) {
    console.error("Registration error:", error);
    message.textContent = error.message || "Registration failed. Please check your connection and try again.";
    message.setAttribute("role", "alert");
  } finally {
    button.disabled = false;
    button.textContent = "Register Now →";
  }
}
// LIFE DROP ADMIN SYSTEM

// LIFE DROP ADMIN DASHBOARD 2.0

// Check the role of an already signed-in account without requiring a password.
// This supports a real denial test for donor accounts authenticated by magic link.
async function checkCurrentAccountAdminAccess() {
  const message = document.getElementById("adminMessage");
  const button = document.getElementById("checkCurrentAccountButton");
  const dashboard = document.getElementById("adminDashboard");
  if (button) button.disabled = true;
  if (message) message.textContent = "Checking the current signed-in account...";

  try {
    const { data: sessionData, error: sessionError } = await db.auth.getSession();
    if (sessionError) throw sessionError;

    const session = sessionData && sessionData.session;
    if (!session || !session.user) {
      if (message) message.textContent = "No signed-in account found. Sign in with the separate donor email using its secure link in this same browser, then return here.";
      return;
    }

    const { data: isAdmin, error: roleError } = await db.rpc("is_life_drop_admin");
    if (roleError) throw roleError;

    if (isAdmin === true) {
      if (message) message.textContent = "This signed-in account is an authorized LIFE DROP administrator. The admin dashboard still requires Admin Login.";
      return;
    }

    if (dashboard) dashboard.hidden = true;
    const logoutRow = document.querySelector(".admin-logout-row");
    if (logoutRow) logoutRow.hidden = true;
    await db.auth.signOut();
    if (message) message.textContent = "You are not an authorized admin. Access denied; donor records were not loaded.";
  } catch (error) {
    console.error("Current account role check failed:", error);
    if (message) message.textContent = "Could not verify this account's permissions. No donor records were loaded. Please try again.";
  } finally {
    if (button) button.disabled = false;
  }
}

async function adminLogin() {
  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;
  const message = document.getElementById("adminMessage");

  const dashboard = document.getElementById("adminDashboard");

  if (!email || !password) {
    message.textContent = "Enter email and password.";
    return;
  }

  const loginButton = document.getElementById("adminLoginButton");
  loginButton.disabled = true;
  message.textContent = "Checking login...";

  try {
  const { error } = await db.auth.signInWithPassword({
    email: email,
    password: password
  });

  if (error) {
    message.textContent = "Login failed. Check your details.";
    return;
  }

  const { data, error: adminError } =
    await db.rpc("is_life_drop_admin");

  if (adminError || data !== true) {
    await db.auth.signOut();
    message.textContent = "You are not an authorized admin.";
    return;
  }

  message.textContent = "Admin login successful.";
  dashboard.hidden = false;
  const logoutRow = document.querySelector(".admin-logout-row");
  if (logoutRow) logoutRow.hidden = false;

  await loadAdminDashboard();
  } catch (error) {
    console.error("Admin login error:", error);
    message.textContent = "Login could not be completed. Check your connection and try again.";
  } finally {
    loginButton.disabled = false;
  }
}



// ADMIN DONOR SEARCH, BLOOD-GROUP FILTER AND PAGINATION
function setupAdminDonorTools(prefix, areaId) {
  const area = document.getElementById(areaId);
  const search = document.getElementById(prefix + "Search");
  const blood = document.getElementById(prefix + "Blood");
  const prev = document.getElementById(prefix + "Prev");
  const next = document.getElementById(prefix + "Next");
  const info = document.getElementById(prefix + "PageInfo");
  if (!area || !search || !blood || !prev || !next || !info) return;

  let page = 1;
  const pageSize = 6;
  const render = () => {
    const cards = Array.from(area.querySelectorAll(".card"));
    const term = search.value.trim().toLocaleLowerCase();
    const group = blood.value;
    const filtered = cards.filter(card => {
      const matchesText = !term || (card.dataset.searchText || "").includes(term);
      const matchesBlood = !group || card.dataset.bloodGroup === group;
      return matchesText && matchesBlood;
    });
    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    page = Math.min(page, pageCount);
    cards.forEach(card => { card.hidden = true; });
    filtered.slice((page - 1) * pageSize, page * pageSize).forEach(card => { card.hidden = false; });
    info.textContent = filtered.length
      ? "Showing " + ((page - 1) * pageSize + 1) + "–" + Math.min(page * pageSize, filtered.length) + " of " + filtered.length
      : "0 results";
    prev.disabled = page <= 1;
    next.disabled = page >= pageCount;
    let empty = area.querySelector(".admin-filter-empty");
    if (!empty) {
      empty = document.createElement("p");
      empty.className = "notice admin-filter-empty";
      area.appendChild(empty);
    }
    empty.hidden = filtered.length !== 0;
    empty.textContent = cards.length ? "No donors match these filters." : "No donor records in this section.";
  };
  search.oninput = () => { page = 1; render(); };
  blood.onchange = () => { page = 1; render(); };
  prev.onclick = () => { page = Math.max(1, page - 1); render(); };
  next.onclick = () => { page += 1; render(); };
  render();
}

// LOAD ADMIN DASHBOARD
async function loadAdminDashboard() {
  // Re-check the administrator role on every dashboard refresh before
  // requesting any donor records. Supabase RLS remains the database guard.
  const { data: authorizedAdmin, error: authorizationError } =
    await db.rpc("is_life_drop_admin");

  if (authorizationError || authorizedAdmin !== true) {
    const dashboard = document.getElementById("adminDashboard");
    const logoutRow = document.querySelector(".admin-logout-row");
    if (dashboard) dashboard.hidden = true;
    if (logoutRow) logoutRow.hidden = true;
    await db.auth.signOut();
    const message = document.getElementById("adminMessage");
    if (message) message.textContent = "Administrator access could not be confirmed. Please sign in again.";
    return;
  }

  const pendingArea = document.getElementById("pendingDonors");
  const verifiedArea = document.getElementById("verifiedDonors");
  const rejectedArea = document.getElementById("rejectedDonors");

  pendingArea.textContent = "Loading...";
  verifiedArea.textContent = "Loading...";
  rejectedArea.textContent = "Loading...";

  const { data, error } = await db
    .from("donors")
    .select("id, full_name, blood_group, city, mobile, consent, public_search_consent, is_verified, is_rejected, rejection_reason, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    pendingArea.textContent = "Could not load donor records.";
    verifiedArea.textContent = "";
    rejectedArea.textContent = "";
    alert(error.message);
    return;
  }

  const donors = data || [];

  // Flag repeated, valid 10-digit mobile numbers for administrator review only.
  // This does not change, hide, reject, or delete any donor record.
  const mobileCounts = new Map();
  donors.forEach(donor => {
    const normalizedMobile = String(donor.mobile || "").replace(/\D/g, "");
    if (/^\d{10}$/.test(normalizedMobile)) {
      mobileCounts.set(normalizedMobile, (mobileCounts.get(normalizedMobile) || 0) + 1);
    }
  });
  const duplicateGroups = new Map();
  donors.forEach(donor => {
    const normalizedMobile = String(donor.mobile || "").replace(/\D/g, "");
    if (/^\d{10}$/.test(normalizedMobile) && mobileCounts.get(normalizedMobile) > 1) {
      if (!duplicateGroups.has(normalizedMobile)) duplicateGroups.set(normalizedMobile, []);
      duplicateGroups.get(normalizedMobile).push(donor);
    }
  });

  const appendDuplicateWarning = (item, donor) => {
    const normalizedMobile = String(donor.mobile || "").replace(/\D/g, "");
    if (/^\d{10}$/.test(normalizedMobile) && mobileCounts.get(normalizedMobile) > 1) {
      const warning = document.createElement("p");
      warning.className = "notice";
      warning.textContent = "Possible duplicate mobile number — manually review this record. No automatic action has been taken.";
      item.appendChild(warning);
    }
  };

  const duplicateReviewArea = document.getElementById("duplicateReview");
  if (duplicateReviewArea) {
    duplicateReviewArea.textContent = "";
    if (duplicateGroups.size === 0) {
      duplicateReviewArea.textContent = "No repeated mobile numbers found.";
    } else {
      duplicateGroups.forEach((group, mobile) => {
        const card = document.createElement("div");
        card.className = "card";
        const heading = document.createElement("h3");
        heading.textContent = group.length + " records share a mobile number ending " + mobile.slice(-4);
        card.appendChild(heading);
        group.forEach(record => {
          const detail = document.createElement("p");
          const status = record.is_rejected ? "Rejected" : record.is_verified ? "Verified" : "Pending";
          detail.textContent = (record.full_name || "Unnamed record") + " — " + (record.city || "City not set") + " — " + status;
          card.appendChild(detail);
        });
        const note = document.createElement("p");
        note.className = "notice";
        note.textContent = "Possible duplicate only. Review records manually; no automatic action has been taken.";
        card.appendChild(note);
        duplicateReviewArea.appendChild(card);
      });
    }
  }

  const pending = donors.filter(d => !d.is_verified && !d.is_rejected);
  const verified = donors.filter(d => d.is_verified && !d.is_rejected);
  const rejected = donors.filter(d => d.is_rejected);

  document.getElementById("totalCount").textContent = donors.length;
  document.getElementById("pendingCount").textContent = pending.length;
  document.getElementById("verifiedCount").textContent = verified.length;
  document.getElementById("rejectedCount").textContent = rejected.length;

  pendingArea.innerHTML = "";
  verifiedArea.innerHTML = "";
  rejectedArea.innerHTML = "";

  if (pending.length === 0) pendingArea.textContent = "No pending donors.";

  pending.forEach(donor => {
    const item = document.createElement("div");
    item.className = "card";
    item.dataset.bloodGroup = donor.blood_group || "";
    item.dataset.searchText = ((donor.full_name || "") + " " + (donor.city || "")).toLocaleLowerCase();
    item.textContent = donor.full_name + " | " + donor.blood_group + " | " + donor.city + " | " + donor.mobile;
    const consentInfo = document.createElement("p");
    consentInfo.className = "notice";
    consentInfo.textContent = "Public search consent: " + (donor.public_search_consent ? "Yes" : "No");
    item.appendChild(consentInfo);
    appendDuplicateWarning(item, donor);

    if (donor.consent) {
      const verifyButton = document.createElement("button");
      verifyButton.className = "btn";
      verifyButton.textContent = "Verify Donor";
      verifyButton.onclick = () => verifyDonor(donor.id);
      item.appendChild(verifyButton);
    }

    const rejectButton = document.createElement("button");
    rejectButton.className = "btn btn-outline";
    rejectButton.textContent = "Reject Donor";
    rejectButton.onclick = () => rejectDonor(donor.id);
    item.appendChild(rejectButton);

    pendingArea.appendChild(item);
  });

  if (verified.length === 0) verifiedArea.textContent = "No verified donors.";

  verified.forEach(donor => {
    const item = document.createElement("div");
    item.className = "card";
    item.dataset.bloodGroup = donor.blood_group || "";
    item.dataset.searchText = ((donor.full_name || "") + " " + (donor.city || "")).toLocaleLowerCase();
    item.textContent = donor.full_name + " | " + donor.blood_group + " | " + donor.city + " | " + donor.mobile;
    const consentInfo = document.createElement("p");
    consentInfo.className = "notice";
    consentInfo.textContent = "Public search consent: " + (donor.public_search_consent ? "Yes" : "No");
    item.appendChild(consentInfo);
    appendDuplicateWarning(item, donor);

    const unverifyButton = document.createElement("button");
    unverifyButton.className = "btn btn-outline";
    unverifyButton.textContent = "Move to Pending";
    unverifyButton.onclick = () => moveDonorToPending(donor.id);
    item.appendChild(unverifyButton);

    if (donor.public_search_consent) {
      const hideButton = document.createElement("button");
      hideButton.className = "btn btn-outline";
      hideButton.textContent = "Remove from Public Search";
      hideButton.onclick = () => removeFromPublicSearch(donor.id);
      item.appendChild(hideButton);
    } else {
      const hiddenNote = document.createElement("p");
      hiddenNote.className = "notice";
      hiddenNote.textContent = "Not listed in public search (consent not enabled).";
      item.appendChild(hiddenNote);
    }

    verifiedArea.appendChild(item);
  });

  if (rejected.length === 0) rejectedArea.textContent = "No rejected donors.";

  rejected.forEach(donor => {
    const item = document.createElement("div");
    item.className = "card";
    item.dataset.bloodGroup = donor.blood_group || "";
    item.dataset.searchText = ((donor.full_name || "") + " " + (donor.city || "")).toLocaleLowerCase();
    item.textContent = donor.full_name + " | " + donor.blood_group + " | " + donor.city + " | Reason: " + (donor.rejection_reason || "Not specified");
    appendDuplicateWarning(item, donor);

    const restoreButton = document.createElement("button");
    restoreButton.className = "btn";
    restoreButton.textContent = "Restore to Pending";
    restoreButton.onclick = () => restoreRejectedDonor(donor.id);
    item.appendChild(restoreButton);

    rejectedArea.appendChild(item);
  });

  setupAdminDonorTools("pending", "pendingDonors");
  setupAdminDonorTools("verified", "verifiedDonors");
  setupAdminDonorTools("rejected", "rejectedDonors");
}


// VERIFY DONOR
async function verifyDonor(id) {
  if (!confirm("Verify this donor after checking the registration and consent details?")) return;

  const { data, error } = await db
    .from("donors")
    .update({
      is_verified: true,
      is_rejected: false,
      rejection_reason: null
    })
    .eq("id", id)
    .eq("is_verified", false)
    .eq("is_rejected", false)
    .eq("consent", true)
    .select("id");

  if (error || !data || data.length === 0) {
    alert("Verification failed.");
    return;
  }

  alert("Donor verified successfully.");
  await loadAdminDashboard();
}

// REMOVE A DONOR FROM PUBLIC SEARCH AFTER CONFIRMING THEIR REQUEST
async function removeFromPublicSearch(id) {
  if (!confirm("Confirm that this donor has requested to stop appearing in public search?")) return;

  const { data, error } = await db
    .from("donors")
    .update({ public_search_consent: false })
    .eq("id", id)
    .eq("public_search_consent", true)
    .select("id");

  if (error || !data || data.length === 0) {
    alert("Could not remove this donor from public search.");
    return;
  }

  alert("Donor removed from public search. Their record remains in the admin dashboard.");
  await loadAdminDashboard();
}

// REJECT DONOR
async function rejectDonor(id) {
  const reason = prompt("Enter reason for rejection:");

  if (reason === null) return;

  if (!reason.trim()) {
    alert("Please enter a rejection reason.");
    return;
  }

  if (!confirm("Reject this donor registration? The record will remain in the admin dashboard and can be restored later.")) return;

  const { data, error } = await db
    .from("donors")
    .update({
      is_rejected: true,
      is_verified: false,
      rejection_reason: reason.trim()
    })
    .eq("id", id)
    .eq("is_verified", false)
    .eq("is_rejected", false)
    .select("id");

  if (error || !data || data.length === 0) {
    alert("Rejection failed.");
    return;
  }

  alert("Donor rejected successfully.");
  await loadAdminDashboard();
}
// MOVE A VERIFIED DONOR BACK TO PENDING
async function moveDonorToPending(id) {
  if (!confirm("Move this verified donor back to pending status?")) return;

  const { data, error } = await db
    .from("donors")
    .update({ is_verified: false })
    .eq("id", id)
    .eq("is_verified", true)
    .eq("is_rejected", false)
    .select("id");

  if (error || !data || data.length === 0) {
    alert("Could not update donor status.");
    return;
  }

  alert("Donor moved to pending successfully.");
  await loadAdminDashboard();
}

// RESTORE A REJECTED DONOR TO PENDING
async function restoreRejectedDonor(id) {
  if (!confirm("Restore this rejected donor to pending review?")) return;

  const { data, error } = await db
    .from("donors")
    .update({
      is_rejected: false,
      is_verified: false,
      rejection_reason: null
    })
    .eq("id", id)
    .eq("is_rejected", true)
    .select("id");

  if (error || !data || data.length === 0) {
    alert("Could not restore donor.");
    return;
  }

  alert("Donor restored to pending successfully.");
  await loadAdminDashboard();
}

// ADMIN LOGOUT
async function adminLogout() {
  const dashboard = document.getElementById("adminDashboard");
  const logoutRow = document.querySelector(".admin-logout-row");
  const message = document.getElementById("adminMessage");

  // Logging out must always clear the browser session. Do not let an
  // authorization-check/network error leave an admin session active.
  try {
    const { error } = await db.auth.signOut();
    if (error) throw error;
  } catch (error) {
    console.error("Admin sign-out error:", error);
    if (message) message.textContent = "The session could not be cleared. Please check your connection and try again.";
    return;
  }

  if (dashboard) dashboard.hidden = true;
  if (logoutRow) logoutRow.hidden = true;

  const pendingArea = document.getElementById("pendingDonors");
  const verifiedArea = document.getElementById("verifiedDonors");
  const rejectedArea = document.getElementById("rejectedDonors");
  if (pendingArea) pendingArea.textContent = "";
  if (verifiedArea) verifiedArea.textContent = "";
  if (rejectedArea) rejectedArea.textContent = "";

  ["totalCount", "pendingCount", "verifiedCount", "rejectedCount"].forEach(id => {
    const counter = document.getElementById(id);
    if (counter) counter.textContent = "0";
  });

  const emailInput = document.getElementById("adminEmail");
  const passwordInput = document.getElementById("adminPassword");
  if (emailInput) emailInput.value = "";
  if (passwordInput) passwordInput.value = "";
  if (message) message.textContent = "Logged out. Your administrator session has been cleared.";
}
