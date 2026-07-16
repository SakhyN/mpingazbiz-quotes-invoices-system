/* AlakheBiz — Login & Sign Up (dual mode: Firebase / demo) */

document.addEventListener("app-ready", () => {
  const tabLogin = document.getElementById("tabLogin");
  const tabSignup = document.getElementById("tabSignup");
  const loginForm = document.getElementById("loginForm");
  const signupForm = document.getElementById("signupForm");
  const errorDiv = document.getElementById("loginError");
  const successDiv = document.getElementById("loginSuccess");
  const demoHint = document.getElementById("demoHint");

  const loginBtn = document.getElementById("loginBtn");
  const signupBtn = document.getElementById("signupBtn");
  const emailInput = document.getElementById("loginEmail");
  const passwordInput = document.getElementById("loginPassword");
  const rememberCheckbox = document.getElementById("rememberMe");

  // Live mode: hide demo hint, redirect if already authenticated
  if (IS_LIVE) {
    demoHint.style.display = "none";
    _auth.onAuthStateChanged(user => {
      if (user) window.location.href = "dashboard.html";
    });
  } else {
    const session = getSession();
    if (session && session.email) {
      window.location.href = "dashboard.html";
      return;
    }
  }

  // Remembered email
  const remembered = localStorage.getItem("rememberedEmail");
  if (remembered) {
    emailInput.value = remembered;
    rememberCheckbox.checked = true;
  }

  /* ---------- helpers ---------- */

  function showError(msg) {
    successDiv.style.display = "none";
    errorDiv.textContent = msg;
    errorDiv.style.display = "block";
    setTimeout(() => (errorDiv.style.display = "none"), 5000);
  }

  function showSuccess(msg) {
    errorDiv.style.display = "none";
    successDiv.textContent = msg;
    successDiv.style.display = "block";
  }

  function setLoading(btn, isLoading, idleText, busyText) {
    btn.disabled = isLoading;
    btn.textContent = isLoading ? busyText : idleText;
  }

  function switchTab(which) {
    const isLogin = which === "login";
    tabLogin.classList.toggle("active", isLogin);
    tabSignup.classList.toggle("active", !isLogin);
    loginForm.classList.toggle("active", isLogin);
    signupForm.classList.toggle("active", !isLogin);
    errorDiv.style.display = "none";
    successDiv.style.display = "none";
  }

  tabLogin.addEventListener("click", () => switchTab("login"));
  tabSignup.addEventListener("click", () => switchTab("signup"));

  function rememberEmail(email) {
    if (rememberCheckbox.checked) localStorage.setItem("rememberedEmail", email);
    else localStorage.removeItem("rememberedEmail");
  }

  function friendlyAuthError(err) {
    const code = err.code || "";
    if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found"))
      return "Invalid email or password.";
    if (code.includes("email-already-in-use"))
      return "That email already has an account. Please log in instead.";
    if (code.includes("weak-password"))
      return "Password too weak — use at least 6 characters.";
    if (code.includes("invalid-email"))
      return "Please enter a valid email address.";
    if (code.includes("too-many-requests"))
      return "Too many attempts. Please wait a minute and try again.";
    if (code.includes("network"))
      return "Network error. Check your connection and try again.";
    return err.message || "Something went wrong. Please try again.";
  }

  /* ---------- LOGIN ---------- */

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
      showError("Please enter both email and password.");
      return;
    }

    setLoading(loginBtn, true, "Login", "Logging in...");

    if (IS_LIVE) {
      try {
        await _auth.signInWithEmailAndPassword(email, password);
        rememberEmail(email);
        window.location.href = "dashboard.html";
      } catch (err) {
        showError(friendlyAuthError(err));
        setLoading(loginBtn, false, "Login", "Logging in...");
      }
    } else {
      // Demo mode
      setTimeout(() => {
        const users = getDemoUsers();
        const user = users.find(u => u.email.toLowerCase() === email && u.password === password);
        if (user) {
          saveSession({
            email: user.email,
            businessName: user.businessName,
            ownerName: user.ownerName,
            loginTime: new Date().toISOString()
          });
          rememberEmail(email);
          window.location.href = "dashboard.html";
        } else {
          showError("Invalid email or password. Try demo@alakhebiz.co.za / demo123 or create an account.");
          setLoading(loginBtn, false, "Login", "Logging in...");
        }
      }, 400);
    }
  });

  /* ---------- SIGN UP ---------- */

  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const businessName = document.getElementById("signupBizName").value.trim();
    const ownerName = document.getElementById("signupOwnerName").value.trim();
    const email = document.getElementById("signupEmail").value.trim().toLowerCase();
    const password = document.getElementById("signupPassword").value;

    if (!businessName || !ownerName || !email || password.length < 6) {
      showError("Please complete all fields. Password must be at least 6 characters.");
      return;
    }

    setLoading(signupBtn, true, "Start 14-Day Free Trial", "Creating your account...");

    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS);

    if (IS_LIVE) {
      try {
        const cred = await _auth.createUserWithEmailAndPassword(email, password);
        // Create the business (tenant) profile
        await _db.collection("businesses").doc(cred.user.uid).set({
          businessName,
          ownerName,
          email,
          vatPercent: 15,
          plan: "Trial",
          trialEndsAt: trialEndsAt.toISOString(),
          createdAt: new Date().toISOString(),
          invoiceNote: "Thank you for your business."
        }, { merge: true });
        window.location.href = "dashboard.html";
      } catch (err) {
        showError(friendlyAuthError(err));
        setLoading(signupBtn, false, "Start 14-Day Free Trial", "Creating your account...");
      }
    } else {
      // Demo mode signup
      setTimeout(() => {
        const users = getDemoUsers();
        if (users.some(u => u.email.toLowerCase() === email)) {
          showError("That email already has an account. Please log in instead.");
          setLoading(signupBtn, false, "Start 14-Day Free Trial", "Creating your account...");
          return;
        }
        users.push({ email, password, businessName, ownerName, createdAt: new Date().toISOString() });
        saveDemoUsers(users);
        saveSession({ email, businessName, ownerName, loginTime: new Date().toISOString() });
        window.location.href = "dashboard.html";
      }, 400);
    }
  });
});
