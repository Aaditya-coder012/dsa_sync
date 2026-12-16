const ClistAdapter = require('./clist/ClistAdapter');

let active = null;
// V1: clist.by is the only contest source. Swap the implementation here, nowhere else.
function getAdapter() {
  if (!active) active = new ClistAdapter();
  return active;
}
const setAdapter = (adapter) => { active = adapter; }; // used by tests

module.exports = { getAdapter, setAdapter };
