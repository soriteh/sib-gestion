/* SIB Gestion — byte sequence to lowercase hexadecimal. */
(function (global) {
  "use strict";
  global.sibBytesToHex = function sibBytesToHex(bytes) {
    return [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("");
  };
})(window);
