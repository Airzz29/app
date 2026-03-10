(function () {
  var splash = document.getElementById('appSplash');
  var shell = document.getElementById('appShell');

  function showAppShell() {
    if (!shell) return;
    shell.classList.remove('app-shell-hidden');
    shell.classList.add('app-shell-visible');
    if (splash) {
      splash.classList.add('app-splash-hide');
      setTimeout(function () {
        if (splash && splash.parentNode) {
          splash.parentNode.removeChild(splash);
        }
      }, 450);
    }
  }

  window.addEventListener('load', function () {
    // Small delay so the splash feels intentional
    setTimeout(showAppShell, 400);
  });

  // Modal handling (generic, with basic focus management)
  var openButtons = document.querySelectorAll('[data-modal-target]');
  var modals = document.querySelectorAll('[data-modal]');
  var openModalCount = 0;

  function getFocusableElements(container) {
    return container.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
  }

  var savedScrollY = 0;

  function openModalById(id, trigger) {
    var modal = document.querySelector(id);
    if (!modal) return;
    var wasOpen = modal.classList.contains('modal-open');
    modal.__trigger = trigger || null;
    modal.setAttribute('aria-hidden', 'false');

    // Portal modal to body so position:fixed is relative to viewport, not a transformed parent
    if (modal.parentNode !== document.body) {
      modal.__modalRestoreParent = modal.parentNode;
      modal.__modalRestoreNext = modal.nextSibling;
      document.body.appendChild(modal);
    }

    modal.classList.add('modal-open');

    if (!wasOpen) {
      openModalCount += 1;
    }
    if (openModalCount === 1) {
      savedScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop;
      document.documentElement.classList.add('has-open-modal');
      document.body.classList.add('has-open-modal');
      document.body.style.top = '-' + savedScrollY + 'px';
    }

    var focusables = getFocusableElements(modal);
    if (focusables.length > 0) {
      focusables[0].focus();
    } else {
      modal.focus();
    }
  }

  function closeModal(modal) {
    // Move focus back to the trigger before hiding the modal
    if (modal.__trigger && typeof modal.__trigger.focus === 'function') {
      modal.__trigger.focus();
    } else {
      if (shell) {
        shell.focus && shell.focus();
      }
    }

    var wasOpen = modal.classList.contains('modal-open');
    modal.setAttribute('aria-hidden', 'true');
    if (wasOpen) {
      modal.classList.remove('modal-open');
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.documentElement.classList.remove('has-open-modal');
        document.body.classList.remove('has-open-modal');
        document.body.style.top = '';
        window.scrollTo(0, savedScrollY);
      }
      // Restore modal back to its original place in the DOM
      var parent = modal.__modalRestoreParent;
      var next = modal.__modalRestoreNext;
      if (parent && modal.parentNode === document.body) {
        if (next) {
          parent.insertBefore(modal, next);
        } else {
          parent.appendChild(modal);
        }
        modal.__modalRestoreParent = null;
        modal.__modalRestoreNext = null;
      }
    }
  }

  openButtons.forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      var target = btn.getAttribute('data-modal-target');
      if (target) {
        openModalById(target, btn);
      }
    });
  });

  modals.forEach(function (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal) {
        closeModal(modal);
      }
    });

    var closeButtons = modal.querySelectorAll('[data-modal-close]');
    closeButtons.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        closeModal(modal);
      });
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      modals.forEach(function (modal) {
        if (modal.classList.contains('modal-open')) {
          closeModal(modal);
        }
      });
    }
  });

  // Wallet actions: when user clicks the submit button, POST via a temp form so the request always fires with cookies.
  function submitWalletForm(form) {
    if (!form || form.getAttribute('method') !== 'POST') return;
    var action = form.getAttribute('action');
    if (!action) return;
    var temp = document.createElement('form');
    temp.method = 'POST';
    temp.action = action;
    temp.style.cssText = 'position:absolute;left:-9999px;top:0;';
    var fd = new FormData(form);
    fd.forEach(function (value, key) {
      var input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = value;
      temp.appendChild(input);
    });
    document.body.appendChild(temp);
    temp.submit();
  }

  ['walletStartingForm', 'walletAddForm', 'walletWithdrawForm', 'walletResetForm'].forEach(
    function (formId) {
      var form = document.getElementById(formId);
      if (!form) return;
      var submitBtn = form.querySelector('button[type="submit"]');
      if (!submitBtn) return;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        e.stopPropagation();
        submitWalletForm(form);
      });
      submitBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        submitWalletForm(form);
      });
    }
  );

  // Previous hauls "load more"
  var loadMoreBtn = document.querySelector('[data-previous-load-more]');
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', function () {
      var hidden = document.querySelectorAll('.previous-haul-hidden');
      hidden.forEach(function (row) {
        row.classList.remove('previous-haul-hidden');
      });
      loadMoreBtn.parentElement.removeChild(loadMoreBtn);
    });
  }

  // Countdown timers (hauls and issues)
  var countdownEls = document.querySelectorAll('[data-countdown-end]');
  if (countdownEls.length) {
    var hasRequestedReload = false;

    function formatRemaining(ms) {
      if (ms <= 0) return 'Expired';
      var totalSec = Math.floor(ms / 1000);
      var days = Math.floor(totalSec / 86400);
      var hours = Math.floor((totalSec % 86400) / 3600);
      var mins = Math.floor((totalSec % 3600) / 60);

      if (days > 0) {
        return days + 'd ' + String(hours).padStart(2, '0') + 'h';
      }
      if (hours > 0) {
        return hours + 'h ' + String(mins).padStart(2, '0') + 'm';
      }
      return mins + 'm';
    }

    function tickCountdowns() {
      var now = Date.now();
      countdownEls.forEach(function (el) {
        var end = el.getAttribute('data-countdown-end');
        if (!end) return;
        var endTime = Date.parse(end);
        if (Number.isNaN(endTime)) return;
        var remaining = endTime - now;

        if (remaining <= 0) {
          el.textContent = 'Expired';
          el.classList.add('countdown-expired');
          if (!hasRequestedReload && el.getAttribute('data-reload-on-expire') === 'true') {
            hasRequestedReload = true;
            setTimeout(function () {
              window.location.reload();
            }, 800);
          }
        } else {
          el.textContent = formatRemaining(remaining);
        }
      });
    }

    tickCountdowns();
    setInterval(tickCountdowns, 60000); // minute-level resolution is enough
  }
})();

