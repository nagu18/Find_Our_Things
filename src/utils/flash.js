function setFlash(req, type, text) {
  req.session.message = { type, text };
}

module.exports = {
  setFlash,
};
