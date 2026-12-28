import '@testing-library/jest-dom/vitest';

// jsdom nu implementează metodele <dialog>.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
};

afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
