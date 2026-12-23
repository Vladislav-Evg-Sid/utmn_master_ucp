function __urlBase64Decode(str) {
  var output = str.replace('-', '+').replace('_', '/');
  switch (output.length % 4) {
    case 0:
      break;
    case 2:
      output += '==';
      break;
    case 3:
      output += '=';
      break;
    default:
      throw 'Illegal base64url string!';
  }

  return window.atob(output);
}

function __getPayloadFromToken(token, encode) {
  var data = {};
  if (typeof token !== 'undefined') {
    var encoded = token.split('.')[1];
    if (encode) {
      return encoded;
    }
    data = JSON.parse(__urlBase64Decode(encoded));
  }

  return data;
}

function __getTokenExpirationDate(dataIdToken) {

  if (!dataIdToken.hasOwnProperty('exp')) {
    return null;
  }

  var date = new Date(0);
  date.setUTCSeconds(dataIdToken.exp);

  return date;
}

function __isTokenExpired(token, offsetSeconds) {

  var decoded;
  decoded = __getPayloadFromToken(token, false);

  var tokenExpirationDate = __getTokenExpirationDate(decoded);
  offsetSeconds = offsetSeconds || 0;

  if (tokenExpirationDate === null) {
    return false;
  }

  // Token expired?
  return !(tokenExpirationDate.valueOf() > (new Date().valueOf() + (offsetSeconds * 1000)));
}

function random() {
  var guidHolder = 'xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx';
  var hex = '0123456789abcdef';
  var r = 0;
  var guidResponse = "";
  for (var i = 0; i < guidHolder.length; i++) {
    if (guidHolder[i] !== '-' && guidHolder[i] !== '4') {
      // each x and y needs to be random
      r = Math.random() * 16 | 0;
    }

    if (guidHolder[i] === 'x') {
      guidResponse += hex[r];
    } else if (guidHolder[i] === 'y') {
      // clock-seq-and-reserved first hex is filtered and remaining hex values are random
      r &= 0x3; // bit and with 0011 to set pos 2 to zero ?0??
      r |= 0x8; // set pos 3 to 1 as 1???
      guidResponse += hex[r];
    } else {
      guidResponse += guidHolder[i];
    }
  }
  return guidResponse;
}

function getState(nonce, authority, client_id) {
  return {
    id: random(),
    //data: this.data,
    created: Date.now() / 1000,
    nonce: nonce,
    authority: authority,
    client_id: client_id
  };
}

// Load JSON text from server hosted file and return JSON parsed object
function loadJSON(filePath) {
  // Load json file;
  var json = loadTextFileAjaxSync(filePath, "application/json");
  // Parse json
  return JSON.parse(json);
}

// Load text with Ajax synchronously: takes path to file and optional MIME type
function loadTextFileAjaxSync(filePath, mimeType) {
  var xmlhttp = new XMLHttpRequest();
  xmlhttp.open("GET", filePath, false);
  if (mimeType != null) {
    if (xmlhttp.overrideMimeType) {
      xmlhttp.overrideMimeType(mimeType);
    }
  }
  xmlhttp.send();
  if (xmlhttp.status == 200) {
    return xmlhttp.responseText;
  } else {
    console.error("Ошибка загрузки конфигурационного файла приложения", xmlhttp.status, xmlhttp.statusText);
    return null;
  }
}

var appConfig = loadJSON('assets/app.config.json');
if (!appConfig.legacy.appConfig.http.disableAuth) {
  var config = appConfig.legacy.appConfig.httpAuth;
  //get token key according to oidc-client implementation
  const tokenKey = "oidc.user:" + config.authUrl + ":" + config.clientId;
  const storeStr = sessionStorage.getItem(tokenKey);
  const store = storeStr ? JSON.parse(storeStr) : null;
  //No redirect callback && No token in storage or token is expired or will be expired soon
  if (!window.location.hash && (!store || __isTokenExpired(store.id_token, 60))) {
    const nonce = random(); //'N' + Math.random() + '' + Date.now();
    const state = getState(nonce, config.authUrl, config.clientId);
    //set state data for oidc-client
    localStorage.setItem("oidc." + state.id, JSON.stringify(state));
    //set redirect url in case of success login callback
    sessionStorage.setItem("app.redirect_url", location.pathname + location.search);
    var url =
      config.authUrl +
      "?response_type=id_token&client_id=" + config.clientId +
      "&redirect_uri=" + config.redirectUrl +
      "&scope=openid&nonce=" + nonce +
      "&state=" + state.id
      + (config.fidp !== undefined && config.fidp ? "&fidp=" + config.fidp : "");
    window.location.href = url;
  }
}


