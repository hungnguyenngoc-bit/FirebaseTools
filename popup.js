document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('toggle');
  const toggleUpdateBtn = document.getElementById('toggle-update-btn');
  const signin = document.getElementById('signin');
  const signout = document.getElementById('signout');
  const signinStatus = document.getElementById('signin-status');
  const signinDebug = document.getElementById('signin-debug');
  const clientSecretInput = document.getElementById('client-secret');
  const KEY = 'abtoolEnabled';
  const UPDATE_CFG_VIS_KEY = 'showUpdateConditionConfigButton';
  const TOKEN_KEY = 'googleAccessToken';
  const CLIENT_SECRET_KEY = 'googleClientSecret';
  const CLIENT_ID =
    '423939773656-s6idsiaqc2mids7d0dg1n1dh60cvc07e.apps.googleusercontent.com';
  const SCOPES = [
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/cloud-platform',
    'openid',
    'email'
  ];
  const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
  const TOKEN_INFO_ENDPOINT = 'https://oauth2.googleapis.com/tokeninfo';

  function setSigninStatus(message, isError = false) {
    signinStatus.textContent = message;
    signinStatus.style.color = isError ? '#b00020' : '#555';
  }

  function setSignedInUI(isSignedIn) {
    signin.style.display = isSignedIn ? 'none' : 'inline-block';
    signout.style.display = isSignedIn ? 'inline-block' : 'none';
    clientSecretInput.style.display = isSignedIn ? 'none' : 'block';
  }

  function setSigninDebug(message) {
    signinDebug.textContent = message;
    signinDebug.style.color = '#888';
  }

  async function showTokenInfo(token) {
    try {
      const res = await fetch(
        `${TOKEN_INFO_ENDPOINT}?access_token=${encodeURIComponent(token)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      const scope = data.scope || '';
      setSigninDebug(`Scopes: ${scope}`);
    } catch {
      // ignore
    }
  }

  function render(isOn) {
    toggle.classList.toggle('on', isOn);
  }

  function renderUpdateBtn(isOn) {
    toggleUpdateBtn.classList.toggle('on', isOn);
  }

  chrome.storage.sync.get([KEY], (res) => {
    const enabled = res[KEY] !== false; // default true
    render(enabled);
  });
  chrome.storage.sync.get([UPDATE_CFG_VIS_KEY], (res) => {
    const enabled = res[UPDATE_CFG_VIS_KEY] === true;
    renderUpdateBtn(enabled);
  });

  toggle.addEventListener('click', () => {
    const isOn = !toggle.classList.contains('on');
    chrome.storage.sync.set({ [KEY]: isOn }, () => render(isOn));
  });
  toggleUpdateBtn.addEventListener('click', () => {
    const isOn = !toggleUpdateBtn.classList.contains('on');
    chrome.storage.sync.set({ [UPDATE_CFG_VIS_KEY]: isOn }, () =>
      renderUpdateBtn(isOn)
    );
  });


  function updateUserInfo(token) {
    fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.email) {
          setSigninStatus(`Signed in as ${data.email}`);
          setSignedInUI(true);
          showTokenInfo(token);
        } else {
          setSigninStatus('Signed in');
          setSignedInUI(true);
          showTokenInfo(token);
        }
      })
      .catch(() => {
        setSigninStatus('Signed in');
        setSignedInUI(true);
      });
  }

  // Check cached auth state without prompting.
  chrome.storage.sync.get([TOKEN_KEY, CLIENT_SECRET_KEY], (res) => {
    const token = res[TOKEN_KEY];
    const storedSecret = res[CLIENT_SECRET_KEY];
    if (storedSecret) {
      clientSecretInput.value = storedSecret;
    }
    if (!token) {
      setSigninStatus('Not signed in');
      setSignedInUI(false);
      return;
    }
    setSignedInUI(true);
    showTokenInfo(token);
    updateUserInfo(token);
  });

  function base64UrlEncode(bytes) {
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  }

  function randomString(length) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return base64UrlEncode(bytes);
  }

  async function sha256(input) {
    const data = new TextEncoder().encode(input);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return new Uint8Array(hash);
  }

  signin.addEventListener('click', () => {
    setSigninStatus('Signing in...');
    const redirectUri = chrome.identity.getRedirectURL();
    setSigninDebug(`Redirect URI: ${redirectUri}`);
    const clientSecret = clientSecretInput.value.trim();
    if (!clientSecret) {
      setSigninStatus('Client secret is required.', true);
      setSignedInUI(false);
      return;
    }
    chrome.storage.sync.set({ [CLIENT_SECRET_KEY]: clientSecret });
    const codeVerifier = randomString(64);
    const state = randomString(16);

    sha256(codeVerifier)
      .then((hashBytes) => {
        const codeChallenge = base64UrlEncode(hashBytes);
        const authUrl =
          'https://accounts.google.com/o/oauth2/v2/auth' +
          `?client_id=${encodeURIComponent(CLIENT_ID)}` +
          `&response_type=code` +
          `&redirect_uri=${encodeURIComponent(redirectUri)}` +
          `&scope=${encodeURIComponent(SCOPES.join(' '))}` +
          `&code_challenge=${encodeURIComponent(codeChallenge)}` +
          `&code_challenge_method=S256` +
          `&state=${encodeURIComponent(state)}` +
          `&prompt=consent`;

        chrome.identity.launchWebAuthFlow(
          { url: authUrl, interactive: true },
          (responseUrl) => {
            if (chrome.runtime.lastError || !responseUrl) {
              setSigninStatus(
                chrome.runtime.lastError?.message || 'Sign-in failed.',
                true
              );
              setSignedInUI(false);
              return;
            }
            const url = new URL(responseUrl);
            const returnedState = url.searchParams.get('state');
            const code = url.searchParams.get('code');
            if (!code || returnedState !== state) {
              setSigninStatus('Sign-in failed: invalid response.', true);
              setSignedInUI(false);
              return;
            }

            const body = new URLSearchParams({
              client_id: CLIENT_ID,
              client_secret: clientSecret,
              code,
              code_verifier: codeVerifier,
              redirect_uri: redirectUri,
              grant_type: 'authorization_code'
            });

            fetch(TOKEN_ENDPOINT, {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body
            })
              .then(async (res) => {
                let data = null;
                try {
                  data = await res.json();
                } catch {
                  data = null;
                }
                return { ok: res.ok, status: res.status, data };
              })
              .then(({ ok, status, data }) => {
                if (!ok || !data || !data.access_token) {
                  const err = data?.error || 'unknown_error';
                  const desc = data?.error_description || 'no token';
                  setSigninStatus('Sign-in failed: no token.', true);
                  setSigninDebug(`Token error (${status}): ${err} - ${desc}`);
                  setSignedInUI(false);
                  return;
                }
                chrome.storage.sync.set({ [TOKEN_KEY]: data.access_token }, () =>
                  updateUserInfo(data.access_token)
                );
                setSignedInUI(true);
              })
              .catch(() => {
                setSigninStatus('Sign-in failed.', true);
                setSignedInUI(false);
              });
          }
        );
      })
      .catch(() => {
        setSigninStatus('Sign-in failed.', true);
        setSignedInUI(false);
      });
  });

  signout.addEventListener('click', () => {
    chrome.storage.sync.remove([TOKEN_KEY], () => {
      setSigninStatus('Signed out');
      setSigninDebug('');
      setSignedInUI(false);
    });
  });
});

