/* Keep the visitor's place when the reduced-motion setting changes while the
   page is open. gsap.matchMedia rebuilds every ScrollTrigger on that change,
   pins come and go, the page height changes and the page lands at the top.
   This records the position first (it is registered before gsap.matchMedia
   runs) and puts it back once the rebuild has refreshed: in proportion to the
   new page height, or exactly where it was if the setting is switched back
   before the visitor scrolls. Self-contained: delete this block if you do
   not need it. */
(function keepScrollOnMotionChange() {
    var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!mq || !mq.addEventListener) return;
    var lastY = window.scrollY;
    var prevY = lastY;
    var lastAt = 0;
    var settleUntil = 0;
    var previous = null;
    var maxScroll = function () {
        return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    };
    var lastMax = maxScroll();
    var watching = false;
    var watchRefresh = function () {
        if (watching || typeof ScrollTrigger === 'undefined') return;
        watching = true;
        ScrollTrigger.addEventListener('refresh', function () {
            if (performance.now() > settleUntil) lastMax = maxScroll();
        });
    };
    window.addEventListener('scroll', function () {
        prevY = lastY;
        lastY = window.scrollY;
        lastAt = performance.now();
        watchRefresh();
    }, { passive: true });
    /* Only the visitor's own input forgets the old place: snapping and other
       scripted scrolls do not count. */
    var forget = function () { if (performance.now() > settleUntil) previous = null; };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (type) {
        window.addEventListener(type, forget, { passive: true });
    });
    window.addEventListener('load', function () { lastMax = maxScroll(); watchRefresh(); });
    mq.addEventListener('change', function () {
        /* A stylesheet change can collapse the page and clamp the scroll in
           the same frame, before this runs: use the position before that. */
        var y = performance.now() - lastAt < 60 && lastY < prevY ? prevY : lastY;
        var back = previous;
        previous = { y: y, reduced: !mq.matches };
        var share = Math.min(1, y / lastMax);
        settleUntil = performance.now() + 700;
        var restore = function () {
            var target = back && back.reduced === mq.matches
                ? back.y
                : Math.round(share * maxScroll());
            target = Math.max(0, Math.min(target, maxScroll()));
            window.scrollTo(0, target);
            lastY = target;
            var lenis = window.lenis;
            if (lenis && lenis.scrollTo) {
                if (lenis.resize) lenis.resize();
                lenis.scrollTo(target, { immediate: true, force: true });
            }
        };
        var hasST = typeof ScrollTrigger !== 'undefined';
        if (hasST) ScrollTrigger.addEventListener('refresh', restore);
        requestAnimationFrame(function () { requestAnimationFrame(restore); });
        setTimeout(restore, 150);
        setTimeout(function () {
            if (hasST) ScrollTrigger.removeEventListener('refresh', restore);
            restore();
            lastMax = maxScroll();
        }, 600);
    });
})();

gsap.registerPlugin(ScrollTrigger);

/* Runs immediately when the DOM is ready, including when this file is deferred. */
(function onReady(init) {
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init, { once: true });
	} else {
		init();
	}
})(function initScrollProgress() {
	document.documentElement.classList.add('has-js');

	const instances = [];
	const handlers = new Map();

	/* CORE: each style remains independently usable through data attributes or JS. */
	class ScrollProgress {
		constructor(element, options = {}) {
			this.element = element;
			this.style = options.style || element.dataset.progressStyle || 'bar';
			this.position = options.position || element.dataset.progressPosition || null;
			this.triggerElement = options.trigger || document.documentElement;
			this.start = options.start || 'top top';
			this.end = options.end || 'bottom bottom';
			this.trigger = null;
			this.update = null;
			this.init();
		}

		init() {
			const element = this.element;
			let render;

			if (this.style === 'bar') {
				const fill = element.querySelector('.progress-bar__fill');
				if (fill) render = function(progress) {
					gsap.set(fill, { scaleX: progress });
				};
			}

			if (this.style === 'circle' || this.style === 'ring') {
				const path = element.querySelector('.progress-circle__fill');
				const text = element.querySelector('.progress-circle__text');
				if (path) {
					const circumference = path.getTotalLength ? path.getTotalLength() : 157;
					gsap.set(path, { strokeDasharray: circumference });
					render = function(progress) {
						gsap.set(path, { strokeDashoffset: circumference * (1 - progress) });
						if (text && text.isConnected) text.textContent = Math.round(progress * 100) + '%';
					};
				}
			}

			if (this.style === 'rail') {
				const fill = element.querySelector('.progress-rail__fill');
				if (fill) render = function(progress) {
					gsap.set(fill, { scaleY: progress });
				};
			}

			if (this.style === 'counter' || this.style === 'percentage') {
				const value = element.querySelector('.progress-counter__value');
				if (value) render = function(progress) {
					if (value.isConnected) value.textContent = String(Math.round(progress * 100)).padStart(3, '0');
				};
			}

			if (!render) return;

			this.update = function(rawProgress) {
				/* Clamp the final fraction so the indicator lands on an exact 100. */
				const progress = rawProgress >= 0.9995 ? 1 : gsap.utils.clamp(0, 1, rawProgress);
				render(progress);
				element.setAttribute('aria-valuenow', Math.round(progress * 100));
			};

			const update = this.update;
			this.trigger = ScrollTrigger.create({
				trigger: this.triggerElement,
				start: this.start,
				end: this.end,
				onUpdate: function(self) { update(self.progress); },
				onRefresh: function(self) { update(self.progress); }
			});
			this.update(this.trigger.progress);
		}

		destroy() {
			if (this.trigger) this.trigger.kill();
			this.trigger = null;
		}
	}

	function mountIndicators() {
		document.querySelectorAll('[data-progress-style]').forEach(function(element) {
			instances.push(new ScrollProgress(element));
		});

		return function cleanupIndicators() {
			instances.forEach(function(instance) { instance.destroy(); });
			instances.length = 0;
		};
	}

	function mountModeSwitcher() {
		const buttons = document.querySelectorAll('[data-mode-button]');
		buttons.forEach(function(button) {
			const handleClick = function() {
				const mode = button.dataset.modeButton;
				document.body.dataset.mode = mode;
				buttons.forEach(function(item) {
					item.setAttribute('aria-pressed', String(item === button));
				});
			};
			button.addEventListener('click', handleClick);
			handlers.set(button, handleClick);
		});
	}

	const ctx = gsap.context(function() {
		const mm = gsap.matchMedia();
		mm.add('(prefers-reduced-motion: no-preference)', mountIndicators);
		/* Progress remains useful in reduced motion; updates are direct, with no scrub. */
		mm.add('(prefers-reduced-motion: reduce)', mountIndicators);
		mountModeSwitcher();
	});

	function destroy() {
		handlers.forEach(function(handler, element) {
			element.removeEventListener('click', handler);
		});
		handlers.clear();
		ctx.revert();
	}

	window.ScrollProgress = ScrollProgress;
	window.gsapContext = ctx;
	window.destroyScrollProgress = destroy;
	window.addEventListener('beforeunload', destroy, { once: true });
});
