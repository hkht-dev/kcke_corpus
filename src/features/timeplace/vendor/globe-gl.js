/*! Trimmed globe.gl for Vāṇī Atlas — DO NOT EDIT: made by scripts/vendor/globe_gl.mjs
 * @generated globe.gl@2.46.2 three-globe@2.45.7 three-render-objects@1.46.0 three@0.187.0
 * globe.gl and the libraries below as one ES module, without three.js's WebGPU renderer, its shading language (TSL)
 * and the h3 hexagon library (stand-ins that throw take their place). `three` and `d3` stay imports of the app.
 *
 * Inside, with their licences (each package's full licence text is in its own folder under node_modules):
 *   @babel/runtime 7.29.17 — MIT — Copyright (c) 2014-present Sebastian McKenzie and other contributors
 *   @turf/boolean-point-in-polygon 7.5.1 — MIT — Copyright (c) 2017 TurfJS
 *   @turf/helpers 7.5.1 — MIT — Copyright (c) 2017 TurfJS
 *   @turf/invariant 7.5.1 — MIT — Copyright (c) 2017 TurfJS
 *   @tweenjs/tween.js 25.0.0 — MIT — Copyright (c) 2010-2012 Tween.js authors.; Easing equations Copyright (c) 2001 Robert Penner http://robertpenner.com/easing/
 *   accessor-fn 1.5.3 — MIT — Copyright (c) 2017 Vasco Asturiano
 *   d3-geo-voronoi 2.1.0 — ISC — Copyright 2018-2021 Philippe Rivière
 *   d3-octree 1.1.0 — MIT — Copyright (c) 2017 Vasco Asturiano
 *   d3-tricontour 1.1.0 — ISC — Copyright 2019-2021 Philippe Rivière
 *   data-bind-mapper 1.0.3 — MIT — Copyright (c) 2024 Vasco Asturiano
 *   delaunator 5.1.0 — ISC — Copyright (c) 2026, Mapbox
 *   dompurify 3.5.1 — (MPL-2.0 OR Apache-2.0)
 *   earcut 3.2.4 — ISC — Copyright (c) 2026, Mapbox
 *   float-tooltip 1.8.1 — MIT — Copyright (c) 2022 Vasco Asturiano
 *   frame-ticker 1.0.3 — MIT — Copyright (c) 2016 Zeh Fernando
 *   globe.gl 2.46.2 — MIT — Copyright (c) 2019 Vasco Asturiano
 *   index-array-by 1.4.2 — MIT — Copyright (c) 2018 Vasco Asturiano
 *   kapsule 1.16.3 — MIT — Copyright (c) 2017 Vasco Asturiano
 *   lodash-es 4.18.1 — MIT — Copyright OpenJS Foundation and other contributors <https://openjsf.org/>
 *   point-in-polygon-hao 1.2.4 — MIT — Copyright (c) 2021 Rowan Winsemius
 *   polished 4.3.1 — MIT — Copyright (c) 2016-Present Brian Hough and Maximilian Stoiber
 *   preact 11.3.0 — MIT — Copyright (c) 2015-present Jason Miller
 *   robust-predicates 3.0.3 — Unlicense
 *   three-conic-polygon-geometry 2.1.5 — MIT — Copyright (c) 2019 Vasco Asturiano
 *   three-geojson-geometry 2.1.2 — MIT — Copyright (c) 2019 Vasco Asturiano
 *   three-globe 2.45.7 — MIT — Copyright (c) 2019 Vasco Asturiano
 *   three-render-objects 1.46.0 — MIT — Copyright (c) 2018 Vasco Asturiano
 *   three-slippy-map-globe 1.0.6 — MIT — Copyright (c) 2024 Vasco Asturiano
 *   tinycolor2 1.6.0 — MIT — Copyright (c), Brian Grinstead, http://briangrinstead.com
 *
 * MIT licence: Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction, including without
 * limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the
 * Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of
 * the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT
 * SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
 * CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
 * IN THE SOFTWARE.
 *
 * ISC licence: Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee
 * is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING
 * ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL,
 * DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
 * WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE
 * USE OR PERFORMANCE OF THIS SOFTWARE.
 * dompurify: (MPL-2.0 OR Apache-2.0); the licence text and the source are in the package (git://github.com/cure53/DOMPurify).
 * robust-predicates: Unlicense; the licence text and the source are in the package (https://github.com/mourner/robust-predicates).
 */
import { AmbientLight as e, BackSide as t, Box3 as n, BoxGeometry as r, BufferAttribute as i, BufferGeometry as a, Camera as o, CircleGeometry as s, Color as c, CubicBezierCurve3 as l, Curve as u, CylinderGeometry as d, DirectionalLight as f, DoubleSide as p, Euler as m, Float32BufferAttribute as h, Frustum as g, Group as _, Line as v, LineBasicMaterial as y, LineSegments as b, Matrix4 as x, Mesh as S, MeshBasicMaterial as C, MeshLambertMaterial as w, MeshPhongMaterial as T, NormalBlending as E, Object3D as D, PerspectiveCamera as O, Points as k, PointsMaterial as ee, REVISION as te, Raycaster as ne, SRGBColorSpace as re, Scene as ie, ShaderChunk as ae, ShaderMaterial as oe, SphereGeometry as se, TextureLoader as ce, Timer as le, TubeGeometry as ue, Vector2 as de, Vector3 as fe, WebGLRenderer as pe } from "three";
import { CSS2DObject as me, CSS2DRenderer as A } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { scaleLinear as he, scaleQuantize as ge, geoBounds as _e, geoCentroid as ve, geoContains as ye, geoDistance as be, geoGraticule10 as xe, geoInterpolate as Se, geoMercatorRaw as Ce, geoRotation as j, geoStereographic as we, interpolateArray as M, interpolateNumber as Te, color as Ee, extent as De, max as Oe, mean as ke, merge as Ae, sum as je, Delaunay as Me, interpolateTurbo as Ne, pointer as Pe, select as Fe } from "d3";
import * as Ie from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Line2 as Le } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry as Re } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial as ze } from "three/examples/jsm/lines/LineMaterial.js";
import { TextGeometry as Be } from "three/examples/jsm/geometries/TextGeometry.js";
import { Font as Ve } from "three/examples/jsm/loaders/FontLoader.js";
import { TrackballControls as He } from "three/addons/controls/TrackballControls.js";
import { ArcballControls as Ue } from "three/addons/controls/ArcballControls.js";
import { OrbitControls as We } from "three/addons/controls/OrbitControls.js";
import { FlyControls as Ge } from "three/addons/controls/FlyControls.js";
import { EffectComposer as Ke } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass as qe } from "three/examples/jsm/postprocessing/RenderPass.js";
// \0rolldown/runtime.js
var Je = Object.create, Ye = Object.defineProperty, Xe = Object.getOwnPropertyDescriptor, Ze = Object.getOwnPropertyNames, Qe = Object.getPrototypeOf, $e = Object.prototype.hasOwnProperty, et = (e, t) => () => (t || (e((t = { exports: {} }).exports, t, t.exports), e = null), t.exports), tt = (e, t) => {
	let n = Object.setPrototypeOf({}, null);
	for (var r in e) Ye(n, r, {
		get: e[r],
		enumerable: !0
	});
	return t & 1 || Ye(n, Symbol.toStringTag, { value: "Module" }), t & 2 ? n : Object.preventExtensions(n);
}, nt = (e, t, n, r) => {
	if (t && typeof t == "object" || typeof t == "function") for (let i of Ze(t)) !$e.call(e, i) && i !== n && (r = Xe(t, i), Ye(e, i, {
		get: r && r.get && !r.configurable ? r.get : () => t[i],
		enumerable: !r || r.enumerable
	}));
	return e;
}, rt = (e, t, n) => (n = e == null ? {} : Je(Qe(e)), nt(t || !e || !e.__esModule || !$e.call(e, "default") ? Ye(n, "default", {
	value: e,
	enumerable: !0
}) : n, e));
// node_modules/lodash-es/isObject.js
function it(e) {
	var t = typeof e;
	return e != null && (t == "object" || t == "function");
}
// node_modules/lodash-es/_freeGlobal.js
var at = typeof global == "object" && global && global.Object === Object && global, ot = typeof self == "object" && self && self.Object === Object && self, st = at || ot || Function("return this")(), ct = function() {
	return st.Date.now();
}, lt = /\s/;
function ut(e) {
	for (var t = e.length; t-- && lt.test(e.charAt(t)););
	return t;
}
// node_modules/lodash-es/_baseTrim.js
var dt = /^\s+/;
function ft(e) {
	return e && e.slice(0, ut(e) + 1).replace(dt, "");
}
// node_modules/lodash-es/_Symbol.js
var pt = st.Symbol, mt = Object.prototype, ht = mt.hasOwnProperty, gt = mt.toString, _t = pt ? pt.toStringTag : void 0;
function vt(e) {
	var t = ht.call(e, _t), n = e[_t];
	try {
		e[_t] = void 0;
		var r = !0;
	} catch {}
	var i = gt.call(e);
	return r && (t ? e[_t] = n : delete e[_t]), i;
}
// node_modules/lodash-es/_objectToString.js
var N = Object.prototype.toString;
function yt(e) {
	return N.call(e);
}
// node_modules/lodash-es/_baseGetTag.js
var bt = "[object Null]", xt = "[object Undefined]", St = pt ? pt.toStringTag : void 0;
function Ct(e) {
	return e == null ? e === void 0 ? xt : bt : St && St in Object(e) ? vt(e) : yt(e);
}
// node_modules/lodash-es/isObjectLike.js
function wt(e) {
	return typeof e == "object" && !!e;
}
// node_modules/lodash-es/isSymbol.js
var Tt = "[object Symbol]";
function Et(e) {
	return typeof e == "symbol" || wt(e) && Ct(e) == Tt;
}
// node_modules/lodash-es/toNumber.js
var Dt = NaN, Ot = /^[-+]0x[0-9a-f]+$/i, kt = /^0b[01]+$/i, At = /^0o[0-7]+$/i, jt = parseInt;
function Mt(e) {
	if (typeof e == "number") return e;
	if (Et(e)) return Dt;
	if (it(e)) {
		var t = typeof e.valueOf == "function" ? e.valueOf() : e;
		e = it(t) ? t + "" : t;
	}
	if (typeof e != "string") return e === 0 ? e : +e;
	e = ft(e);
	var n = kt.test(e);
	return n || At.test(e) ? jt(e.slice(2), n ? 2 : 8) : Ot.test(e) ? Dt : +e;
}
// node_modules/lodash-es/debounce.js
var Nt = "Expected a function", Pt = Math.max, Ft = Math.min;
function It(e, t, n) {
	var r, i, a, o, s, c, l = 0, u = !1, d = !1, f = !0;
	if (typeof e != "function") throw TypeError(Nt);
	t = Mt(t) || 0, it(n) && (u = !!n.leading, d = "maxWait" in n, a = d ? Pt(Mt(n.maxWait) || 0, t) : a, f = "trailing" in n ? !!n.trailing : f);
	function p(t) {
		var n = r, a = i;
		return r = i = void 0, l = t, o = e.apply(a, n), o;
	}
	function m(e) {
		return l = e, s = setTimeout(_, t), u ? p(e) : o;
	}
	function h(e) {
		var n = e - c, r = e - l, i = t - n;
		return d ? Ft(i, a - r) : i;
	}
	function g(e) {
		var n = e - c, r = e - l;
		return c === void 0 || n >= t || n < 0 || d && r >= a;
	}
	function _() {
		var e = ct();
		if (g(e)) return v(e);
		s = setTimeout(_, h(e));
	}
	function v(e) {
		return s = void 0, f && r ? p(e) : (r = i = void 0, o);
	}
	function y() {
		var e = ct(), n = g(e);
		if (r = arguments, i = this, c = e, n) {
			if (s === void 0) return m(c);
			if (d) return clearTimeout(s), s = setTimeout(_, t), p(c);
		}
		return s === void 0 && (s = setTimeout(_, t)), o;
	}
	return y.cancel = function() {
		s !== void 0 && clearTimeout(s), l = 0, r = c = i = s = void 0;
	}, y.flush = function() {
		return s === void 0 ? o : v(ct());
	}, y;
}
// node_modules/kapsule/dist/kapsule.mjs
function Lt(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Rt(e) {
	if (Array.isArray(e)) return e;
}
function zt(e, t) {
	if (!(e instanceof t)) throw TypeError("Cannot call a class as a function");
}
function Bt(e, t, n) {
	return Object.defineProperty(e, "prototype", { writable: !1 }), e;
}
function Vt(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t !== 0) for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Ht() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Ut(e, t) {
	return Rt(e) || Vt(e, t) || Wt(e, t) || Ht();
}
function Wt(e, t) {
	if (e) {
		if (typeof e == "string") return Lt(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Lt(e, t) : void 0;
	}
}
var Gt = /*#__PURE__*/ Bt(function e(t, n) {
	var r = n.default, i = r === void 0 ? null : r, a = n.triggerUpdate, o = a === void 0 || a, s = n.onChange, c = s === void 0 ? function(e, t) {} : s;
	zt(this, e), this.name = t, this.defaultVal = i, this.triggerUpdate = o, this.onChange = c;
});
function P(e) {
	var t = e.stateInit, n = t === void 0 ? function() {
		return {};
	} : t, r = e.props, i = r === void 0 ? {} : r, a = e.methods, o = a === void 0 ? {} : a, s = e.aliases, c = s === void 0 ? {} : s, l = e.init, u = l === void 0 ? function() {} : l, d = e.update, f = d === void 0 ? function() {} : d, p = Object.keys(i).map(function(e) {
		return new Gt(e, i[e]);
	});
	return function e() {
		var t = [...arguments], r = !!(this instanceof e && this.constructor), i = r ? t.shift() : void 0, a = t[0], s = a === void 0 ? {} : a, l = Object.assign({}, n instanceof Function ? n(s) : n, { initialised: !1 }), d = {};
		function m(e) {
			return h(e, s), g(), m;
		}
		var h = function(e, t) {
			u.call(m, e, l, t), l.initialised = !0;
		}, g = It(function() {
			l.initialised && (f.call(m, l, d), d = {});
		}, 1);
		return p.forEach(function(e) {
			m[e.name] = t(e);
			function t(e) {
				var t = e.name, n = e.triggerUpdate, r = n !== void 0 && n, i = e.onChange, a = i === void 0 ? function(e, t) {} : i, o = e.defaultVal, s = o === void 0 ? null : o;
				return function(e) {
					var n = l[t];
					if (!arguments.length) return n;
					var i = e === void 0 ? s : e;
					return l[t] = i, a.call(m, i, l, n), !d.hasOwnProperty(t) && (d[t] = n), r && g(), m;
				};
			}
		}), Object.keys(o).forEach(function(e) {
			m[e] = function() {
				var t, n = [...arguments];
				return (t = o[e]).call.apply(t, [m, l].concat(n));
			};
		}), Object.entries(c).forEach(function(e) {
			var t = Ut(e, 2), n = t[0];
			return m[n] = m[t[1]];
		}), m.resetProps = function() {
			return p.forEach(function(e) {
				m[e.name](e.defaultVal);
			}), m;
		}, m.resetProps(), l._rerender = g, r && i && m(i), m;
	};
}
// node_modules/@tweenjs/tween.js/dist/tween.esm.js
var F = Object.freeze({
	Linear: Object.freeze({
		None: function(e) {
			return e;
		},
		In: function(e) {
			return e;
		},
		Out: function(e) {
			return e;
		},
		InOut: function(e) {
			return e;
		}
	}),
	Quadratic: Object.freeze({
		In: function(e) {
			return e * e;
		},
		Out: function(e) {
			return e * (2 - e);
		},
		InOut: function(e) {
			return (e *= 2) < 1 ? .5 * e * e : -.5 * (--e * (e - 2) - 1);
		}
	}),
	Cubic: Object.freeze({
		In: function(e) {
			return e * e * e;
		},
		Out: function(e) {
			return --e * e * e + 1;
		},
		InOut: function(e) {
			return (e *= 2) < 1 ? .5 * e * e * e : .5 * ((e -= 2) * e * e + 2);
		}
	}),
	Quartic: Object.freeze({
		In: function(e) {
			return e * e * e * e;
		},
		Out: function(e) {
			return 1 - --e * e * e * e;
		},
		InOut: function(e) {
			return (e *= 2) < 1 ? .5 * e * e * e * e : -.5 * ((e -= 2) * e * e * e - 2);
		}
	}),
	Quintic: Object.freeze({
		In: function(e) {
			return e * e * e * e * e;
		},
		Out: function(e) {
			return --e * e * e * e * e + 1;
		},
		InOut: function(e) {
			return (e *= 2) < 1 ? .5 * e * e * e * e * e : .5 * ((e -= 2) * e * e * e * e + 2);
		}
	}),
	Sinusoidal: Object.freeze({
		In: function(e) {
			return 1 - Math.sin((1 - e) * Math.PI / 2);
		},
		Out: function(e) {
			return Math.sin(e * Math.PI / 2);
		},
		InOut: function(e) {
			return .5 * (1 - Math.sin(Math.PI * (.5 - e)));
		}
	}),
	Exponential: Object.freeze({
		In: function(e) {
			return e === 0 ? 0 : 1024 ** (e - 1);
		},
		Out: function(e) {
			return e === 1 ? 1 : 1 - 2 ** (-10 * e);
		},
		InOut: function(e) {
			return e === 0 ? 0 : e === 1 ? 1 : (e *= 2) < 1 ? .5 * 1024 ** (e - 1) : .5 * (-(2 ** (-10 * (e - 1))) + 2);
		}
	}),
	Circular: Object.freeze({
		In: function(e) {
			return 1 - Math.sqrt(1 - e * e);
		},
		Out: function(e) {
			return Math.sqrt(1 - --e * e);
		},
		InOut: function(e) {
			return (e *= 2) < 1 ? -.5 * (Math.sqrt(1 - e * e) - 1) : .5 * (Math.sqrt(1 - (e -= 2) * e) + 1);
		}
	}),
	Elastic: Object.freeze({
		In: function(e) {
			return e === 0 ? 0 : e === 1 ? 1 : -(2 ** (10 * (e - 1))) * Math.sin((e - 1.1) * 5 * Math.PI);
		},
		Out: function(e) {
			return e === 0 ? 0 : e === 1 ? 1 : 2 ** (-10 * e) * Math.sin((e - .1) * 5 * Math.PI) + 1;
		},
		InOut: function(e) {
			return e === 0 ? 0 : e === 1 ? 1 : (e *= 2, e < 1 ? -.5 * 2 ** (10 * (e - 1)) * Math.sin((e - 1.1) * 5 * Math.PI) : .5 * 2 ** (-10 * (e - 1)) * Math.sin((e - 1.1) * 5 * Math.PI) + 1);
		}
	}),
	Back: Object.freeze({
		In: function(e) {
			var t = 1.70158;
			return e === 1 ? 1 : e * e * ((t + 1) * e - t);
		},
		Out: function(e) {
			var t = 1.70158;
			return e === 0 ? 0 : --e * e * ((t + 1) * e + t) + 1;
		},
		InOut: function(e) {
			var t = 2.5949095;
			return (e *= 2) < 1 ? .5 * (e * e * ((t + 1) * e - t)) : .5 * ((e -= 2) * e * ((t + 1) * e + t) + 2);
		}
	}),
	Bounce: Object.freeze({
		In: function(e) {
			return 1 - F.Bounce.Out(1 - e);
		},
		Out: function(e) {
			return e < 1 / 2.75 ? 7.5625 * e * e : e < 2 / 2.75 ? 7.5625 * (e -= 1.5 / 2.75) * e + .75 : e < 2.5 / 2.75 ? 7.5625 * (e -= 2.25 / 2.75) * e + .9375 : 7.5625 * (e -= 2.625 / 2.75) * e + .984375;
		},
		InOut: function(e) {
			return e < .5 ? F.Bounce.In(e * 2) * .5 : F.Bounce.Out(e * 2 - 1) * .5 + .5;
		}
	}),
	generatePow: function(e) {
		return e === void 0 && (e = 4), e = e < 2 ** -52 ? 2 ** -52 : e, e = e > 1e4 ? 1e4 : e, {
			In: function(t) {
				return t ** +e;
			},
			Out: function(t) {
				return 1 - (1 - t) ** e;
			},
			InOut: function(t) {
				return t < .5 ? (t * 2) ** e / 2 : (1 - (2 - t * 2) ** e) / 2 + .5;
			}
		};
	}
}), Kt = function() {
	return performance.now();
}, qt = function() {
	function e() {
		var e = [...arguments];
		this._tweens = {}, this._tweensAddedDuringUpdate = {}, this.add.apply(this, e);
	}
	return e.prototype.getAll = function() {
		var e = this;
		return Object.keys(this._tweens).map(function(t) {
			return e._tweens[t];
		});
	}, e.prototype.removeAll = function() {
		this._tweens = {};
	}, e.prototype.add = function() {
		for (var e, t = [...arguments], n = 0, r = t; n < r.length; n++) {
			var i = r[n];
			(e = i._group) == null || e.remove(i), i._group = this, this._tweens[i.getId()] = i, this._tweensAddedDuringUpdate[i.getId()] = i;
		}
	}, e.prototype.remove = function() {
		for (var e = [...arguments], t = 0, n = e; t < n.length; t++) {
			var r = n[t];
			r._group = void 0, delete this._tweens[r.getId()], delete this._tweensAddedDuringUpdate[r.getId()];
		}
	}, e.prototype.allStopped = function() {
		return this.getAll().every(function(e) {
			return !e.isPlaying();
		});
	}, e.prototype.update = function(e, t) {
		e === void 0 && (e = Kt()), t === void 0 && (t = !0);
		var n = Object.keys(this._tweens);
		if (n.length !== 0) for (; n.length > 0;) {
			this._tweensAddedDuringUpdate = {};
			for (var r = 0; r < n.length; r++) {
				var i = this._tweens[n[r]], a = !t;
				i && i.update(e, a) === !1 && !t && this.remove(i);
			}
			n = Object.keys(this._tweensAddedDuringUpdate);
		}
	}, e;
}(), Jt = {
	Linear: function(e, t) {
		var n = e.length - 1, r = n * t, i = Math.floor(r), a = Jt.Utils.Linear;
		return t < 0 ? a(e[0], e[1], r) : t > 1 ? a(e[n], e[n - 1], n - r) : a(e[i], e[i + 1 > n ? n : i + 1], r - i);
	},
	Bezier: function(e, t) {
		for (var n = 0, r = e.length - 1, i = Math.pow, a = Jt.Utils.Bernstein, o = 0; o <= r; o++) n += i(1 - t, r - o) * i(t, o) * e[o] * a(r, o);
		return n;
	},
	CatmullRom: function(e, t) {
		var n = e.length - 1, r = n * t, i = Math.floor(r), a = Jt.Utils.CatmullRom;
		return e[0] === e[n] ? (t < 0 && (i = Math.floor(r = n * (1 + t))), a(e[(i - 1 + n) % n], e[i], e[(i + 1) % n], e[(i + 2) % n], r - i)) : t < 0 ? e[0] - (a(e[0], e[0], e[1], e[1], -r) - e[0]) : t > 1 ? e[n] - (a(e[n], e[n], e[n - 1], e[n - 1], r - n) - e[n]) : a(e[i ? i - 1 : 0], e[i], e[n < i + 1 ? n : i + 1], e[n < i + 2 ? n : i + 2], r - i);
	},
	Utils: {
		Linear: function(e, t, n) {
			return (t - e) * n + e;
		},
		Bernstein: function(e, t) {
			var n = Jt.Utils.Factorial;
			return n(e) / n(t) / n(e - t);
		},
		Factorial: (function() {
			var e = [1];
			return function(t) {
				var n = 1;
				if (e[t]) return e[t];
				for (var r = t; r > 1; r--) n *= r;
				return e[t] = n, n;
			};
		})(),
		CatmullRom: function(e, t, n, r, i) {
			var a = (n - e) * .5, o = (r - t) * .5, s = i * i, c = i * s;
			return (2 * t - 2 * n + a + o) * c + (-3 * t + 3 * n - 2 * a - o) * s + a * i + t;
		}
	}
}, Yt = function() {
	function e() {}
	return e.nextId = function() {
		return e._nextId++;
	}, e._nextId = 0, e;
}(), Xt = new qt(), Zt = function() {
	function e(e, t) {
		this._isPaused = !1, this._pauseStart = 0, this._valuesStart = {}, this._valuesEnd = {}, this._valuesStartRepeat = {}, this._duration = 1e3, this._isDynamic = !1, this._initialRepeat = 0, this._repeat = 0, this._yoyo = !1, this._isPlaying = !1, this._reversed = !1, this._delayTime = 0, this._startTime = 0, this._easingFunction = F.Linear.None, this._interpolationFunction = Jt.Linear, this._chainedTweens = [], this._onStartCallbackFired = !1, this._onEveryStartCallbackFired = !1, this._id = Yt.nextId(), this._isChainStopped = !1, this._propertiesAreSetUp = !1, this._goToEnd = !1, this._object = e, typeof t == "object" ? (this._group = t, t.add(this)) : t === !0 && (this._group = Xt, Xt.add(this));
	}
	return e.prototype.getId = function() {
		return this._id;
	}, e.prototype.isPlaying = function() {
		return this._isPlaying;
	}, e.prototype.isPaused = function() {
		return this._isPaused;
	}, e.prototype.getDuration = function() {
		return this._duration;
	}, e.prototype.to = function(e, t) {
		if (t === void 0 && (t = 1e3), this._isPlaying) throw Error("Can not call Tween.to() while Tween is already started or paused. Stop the Tween first.");
		return this._valuesEnd = e, this._propertiesAreSetUp = !1, this._duration = t < 0 ? 0 : t, this;
	}, e.prototype.duration = function(e) {
		return e === void 0 && (e = 1e3), this._duration = e < 0 ? 0 : e, this;
	}, e.prototype.dynamic = function(e) {
		return e === void 0 && (e = !1), this._isDynamic = e, this;
	}, e.prototype.start = function(e, t) {
		if (e === void 0 && (e = Kt()), t === void 0 && (t = !1), this._isPlaying) return this;
		if (this._repeat = this._initialRepeat, this._reversed) for (var n in this._reversed = !1, this._valuesStartRepeat) this._swapEndStartRepeatValues(n), this._valuesStart[n] = this._valuesStartRepeat[n];
		if (this._isPlaying = !0, this._isPaused = !1, this._onStartCallbackFired = !1, this._onEveryStartCallbackFired = !1, this._isChainStopped = !1, this._startTime = e, this._startTime += this._delayTime, !this._propertiesAreSetUp || t) {
			if (this._propertiesAreSetUp = !0, !this._isDynamic) {
				var r = {};
				for (var i in this._valuesEnd) r[i] = this._valuesEnd[i];
				this._valuesEnd = r;
			}
			this._setupProperties(this._object, this._valuesStart, this._valuesEnd, this._valuesStartRepeat, t);
		}
		return this;
	}, e.prototype.startFromCurrentValues = function(e) {
		return this.start(e, !0);
	}, e.prototype._setupProperties = function(e, t, n, r, i) {
		for (var a in n) {
			var o = e[a], s = Array.isArray(o), c = s ? "array" : typeof o, l = !s && Array.isArray(n[a]);
			if (c !== "undefined" && c !== "function") {
				if (l) {
					var u = n[a];
					if (u.length === 0) continue;
					for (var d = [o], f = 0, p = u.length; f < p; f += 1) {
						var m = this._handleRelativeValue(o, u[f]);
						if (isNaN(m)) {
							l = !1, console.warn("Found invalid interpolation list. Skipping.");
							break;
						}
						d.push(m);
					}
					l && (n[a] = d);
				}
				if ((c === "object" || s) && o && !l) {
					t[a] = s ? [] : {};
					var h = o;
					for (var g in h) t[a][g] = h[g];
					r[a] = s ? [] : {};
					var u = n[a];
					if (!this._isDynamic) {
						var _ = {};
						for (var g in u) _[g] = u[g];
						n[a] = u = _;
					}
					this._setupProperties(h, t[a], u, r[a], i);
				} else (t[a] === void 0 || i) && (t[a] = o), s || (t[a] *= 1), r[a] = l ? n[a].slice().reverse() : t[a] || 0;
			}
		}
	}, e.prototype.stop = function() {
		return this._isChainStopped || (this._isChainStopped = !0, this.stopChainedTweens()), this._isPlaying && (this._isPlaying = !1, this._isPaused = !1, this._onStopCallback && this._onStopCallback(this._object)), this;
	}, e.prototype.end = function() {
		return this._goToEnd = !0, this.update(this._startTime + this._duration), this;
	}, e.prototype.pause = function(e) {
		return e === void 0 && (e = Kt()), this._isPaused || !this._isPlaying || (this._isPaused = !0, this._pauseStart = e), this;
	}, e.prototype.resume = function(e) {
		return e === void 0 && (e = Kt()), !this._isPaused || !this._isPlaying || (this._isPaused = !1, this._startTime += e - this._pauseStart, this._pauseStart = 0), this;
	}, e.prototype.stopChainedTweens = function() {
		for (var e = 0, t = this._chainedTweens.length; e < t; e++) this._chainedTweens[e].stop();
		return this;
	}, e.prototype.group = function(e) {
		return e ? (e.add(this), this) : (console.warn("tween.group() without args has been removed, use group.add(tween) instead."), this);
	}, e.prototype.remove = function() {
		var e;
		return (e = this._group) == null || e.remove(this), this;
	}, e.prototype.delay = function(e) {
		return e === void 0 && (e = 0), this._delayTime = e, this;
	}, e.prototype.repeat = function(e) {
		return e === void 0 && (e = 0), this._initialRepeat = e, this._repeat = e, this;
	}, e.prototype.repeatDelay = function(e) {
		return this._repeatDelayTime = e, this;
	}, e.prototype.yoyo = function(e) {
		return e === void 0 && (e = !1), this._yoyo = e, this;
	}, e.prototype.easing = function(e) {
		return e === void 0 && (e = F.Linear.None), this._easingFunction = e, this;
	}, e.prototype.interpolation = function(e) {
		return e === void 0 && (e = Jt.Linear), this._interpolationFunction = e, this;
	}, e.prototype.chain = function() {
		var e = [...arguments];
		return this._chainedTweens = e, this;
	}, e.prototype.onStart = function(e) {
		return this._onStartCallback = e, this;
	}, e.prototype.onEveryStart = function(e) {
		return this._onEveryStartCallback = e, this;
	}, e.prototype.onUpdate = function(e) {
		return this._onUpdateCallback = e, this;
	}, e.prototype.onRepeat = function(e) {
		return this._onRepeatCallback = e, this;
	}, e.prototype.onComplete = function(e) {
		return this._onCompleteCallback = e, this;
	}, e.prototype.onStop = function(e) {
		return this._onStopCallback = e, this;
	}, e.prototype.update = function(t, n) {
		var r = this;
		if (t === void 0 && (t = Kt()), n === void 0 && (n = e.autoStartOnUpdate), this._isPaused) return !0;
		var i;
		if (!this._goToEnd && !this._isPlaying) {
			if (n) this.start(t, !0);
			else return !1;
		}
		if (this._goToEnd = !1, t < this._startTime) return !0;
		this._onStartCallbackFired === !1 && (this._onStartCallback && this._onStartCallback(this._object), this._onStartCallbackFired = !0), this._onEveryStartCallbackFired === !1 && (this._onEveryStartCallback && this._onEveryStartCallback(this._object), this._onEveryStartCallbackFired = !0);
		var a = t - this._startTime, o = this._duration + (this._repeatDelayTime ?? this._delayTime), s = this._duration + this._repeat * o, c = function() {
			if (r._duration === 0 || a > s) return 1;
			var e = a - Math.trunc(a / o) * o, t = Math.min(e / r._duration, 1);
			return t === 0 && a === r._duration ? 1 : t;
		}(), l = this._easingFunction(c);
		if (this._updateProperties(this._object, this._valuesStart, this._valuesEnd, l), this._onUpdateCallback && this._onUpdateCallback(this._object, c), this._duration === 0 || a >= this._duration) {
			if (this._repeat > 0) {
				var u = Math.min(Math.trunc((a - this._duration) / o) + 1, this._repeat);
				for (i in isFinite(this._repeat) && (this._repeat -= u), this._valuesStartRepeat) !this._yoyo && typeof this._valuesEnd[i] == "string" && (this._valuesStartRepeat[i] = this._valuesStartRepeat[i] + parseFloat(this._valuesEnd[i])), this._yoyo && this._swapEndStartRepeatValues(i), this._valuesStart[i] = this._valuesStartRepeat[i];
				return this._yoyo && (this._reversed = !this._reversed), this._startTime += o * u, this._onRepeatCallback && this._onRepeatCallback(this._object), this._onEveryStartCallbackFired = !1, !0;
			}
			this._onCompleteCallback && this._onCompleteCallback(this._object);
			for (var d = 0, f = this._chainedTweens.length; d < f; d++) this._chainedTweens[d].start(this._startTime + this._duration, !1);
			return this._isPlaying = !1, !1;
		}
		return !0;
	}, e.prototype._updateProperties = function(e, t, n, r) {
		for (var i in n) if (t[i] !== void 0) {
			var a = t[i] || 0, o = n[i];
			!Array.isArray(e[i]) && Array.isArray(o) ? e[i] = this._interpolationFunction(o, r) : typeof o == "object" && o ? this._updateProperties(e[i], a, o, r) : (o = this._handleRelativeValue(a, o), typeof o == "number" && (e[i] = a + (o - a) * r));
		}
	}, e.prototype._handleRelativeValue = function(e, t) {
		return typeof t == "string" ? t.charAt(0) === "+" || t.charAt(0) === "-" ? e + parseFloat(t) : parseFloat(t) : t;
	}, e.prototype._swapEndStartRepeatValues = function(e) {
		var t = this._valuesStartRepeat[e], n = this._valuesEnd[e];
		typeof n == "string" ? this._valuesStartRepeat[e] = this._valuesStartRepeat[e] + parseFloat(n) : this._valuesStartRepeat[e] = this._valuesEnd[e], this._valuesEnd[e] = t;
	}, e.autoStartOnUpdate = !1, e;
}();
Yt.nextId;
var Qt = Xt;
Qt.getAll.bind(Qt), Qt.removeAll.bind(Qt), Qt.add.bind(Qt), Qt.remove.bind(Qt), Qt.update.bind(Qt);
function $t(e, t, n, r, i) {
	if (isNaN(t) || isNaN(n) || isNaN(r)) return e;
	var a, o = e._root, s = { data: i }, c = e._x0, l = e._y0, u = e._z0, d = e._x1, f = e._y1, p = e._z1, m, h, g, _, v, y, b, x, S, C, w;
	if (!o) return e._root = s, e;
	for (; o.length;) if ((b = t >= (m = (c + d) / 2)) ? c = m : d = m, (x = n >= (h = (l + f) / 2)) ? l = h : f = h, (S = r >= (g = (u + p) / 2)) ? u = g : p = g, a = o, !(o = o[C = S << 2 | x << 1 | b])) return a[C] = s, e;
	if (_ = +e._x.call(null, o.data), v = +e._y.call(null, o.data), y = +e._z.call(null, o.data), t === _ && n === v && r === y) return s.next = o, a ? a[C] = s : e._root = s, e;
	do
		a = a ? a[C] = Array(8) : e._root = Array(8), (b = t >= (m = (c + d) / 2)) ? c = m : d = m, (x = n >= (h = (l + f) / 2)) ? l = h : f = h, (S = r >= (g = (u + p) / 2)) ? u = g : p = g;
	while ((C = S << 2 | x << 1 | b) == (w = (y >= g) << 2 | (v >= h) << 1 | _ >= m));
	return a[w] = o, a[C] = s, e;
}
// node_modules/d3-octree/src/octant.js
function I(e, t, n, r, i, a, o) {
	this.node = e, this.x0 = t, this.y0 = n, this.z0 = r, this.x1 = i, this.y1 = a, this.z1 = o;
}
// node_modules/d3-octree/src/findAll.js
var en = (e, t, n, r, i, a) => Math.sqrt((e - r) ** 2 + (t - i) ** 2 + (n - a) ** 2);
// node_modules/d3-octree/src/x.js
function tn(e) {
	return e[0];
}
// node_modules/d3-octree/src/y.js
function nn(e) {
	return e[1];
}
// node_modules/d3-octree/src/z.js
function rn(e) {
	return e[2];
}
// node_modules/d3-octree/src/octree.js
function an(e, t, n, r) {
	var i = new on(t ?? tn, n ?? nn, r ?? rn, NaN, NaN, NaN, NaN, NaN, NaN);
	return e == null ? i : i.addAll(e);
}
function on(e, t, n, r, i, a, o, s, c) {
	this._x = e, this._y = t, this._z = n, this._x0 = r, this._y0 = i, this._z0 = a, this._x1 = o, this._y1 = s, this._z1 = c, this._root = void 0;
}
function sn(e) {
	for (var t = { data: e.data }, n = t; e = e.next;) n = n.next = { data: e.data };
	return t;
}
var cn = an.prototype = on.prototype;
cn.copy = function() {
	var e = new on(this._x, this._y, this._z, this._x0, this._y0, this._z0, this._x1, this._y1, this._z1), t = this._root, n, r;
	if (!t) return e;
	if (!t.length) return e._root = sn(t), e;
	for (n = [{
		source: t,
		target: e._root = Array(8)
	}]; t = n.pop();) for (var i = 0; i < 8; ++i) (r = t.source[i]) && (r.length ? n.push({
		source: r,
		target: t.target[i] = Array(8)
	}) : t.target[i] = sn(r));
	return e;
}, cn.add = function(e) {
	let t = +this._x.call(null, e), n = +this._y.call(null, e), r = +this._z.call(null, e);
	return $t(this.cover(t, n, r), t, n, r, e);
}, cn.addAll = function(e) {
	Array.isArray(e) || (e = Array.from(e));
	let t = e.length, n = new Float64Array(t), r = new Float64Array(t), i = new Float64Array(t), a = 1e400, o = 1e400, s = 1e400, c = -1e400, l = -1e400, u = -1e400;
	for (let d = 0, f, p, m, h; d < t; ++d) isNaN(p = +this._x.call(null, f = e[d])) || isNaN(m = +this._y.call(null, f)) || isNaN(h = +this._z.call(null, f)) || (n[d] = p, r[d] = m, i[d] = h, p < a && (a = p), p > c && (c = p), m < o && (o = m), m > l && (l = m), h < s && (s = h), h > u && (u = h));
	if (a > c || o > l || s > u) return this;
	this.cover(a, o, s).cover(c, l, u);
	for (let a = 0; a < t; ++a) $t(this, n[a], r[a], i[a], e[a]);
	return this;
}, cn.cover = function(e, t, n) {
	if (isNaN(e = +e) || isNaN(t = +t) || isNaN(n = +n)) return this;
	var r = this._x0, i = this._y0, a = this._z0, o = this._x1, s = this._y1, c = this._z1;
	if (isNaN(r)) o = (r = Math.floor(e)) + 1, s = (i = Math.floor(t)) + 1, c = (a = Math.floor(n)) + 1;
	else {
		for (var l = o - r || 1, u = this._root, d, f; r > e || e >= o || i > t || t >= s || a > n || n >= c;) switch (f = (n < a) << 2 | (t < i) << 1 | e < r, d = Array(8), d[f] = u, u = d, l *= 2, f) {
			case 0:
				o = r + l, s = i + l, c = a + l;
				break;
			case 1:
				r = o - l, s = i + l, c = a + l;
				break;
			case 2:
				o = r + l, i = s - l, c = a + l;
				break;
			case 3:
				r = o - l, i = s - l, c = a + l;
				break;
			case 4:
				o = r + l, s = i + l, a = c - l;
				break;
			case 5:
				r = o - l, s = i + l, a = c - l;
				break;
			case 6:
				o = r + l, i = s - l, a = c - l;
				break;
			case 7: r = o - l, i = s - l, a = c - l;
		}
		this._root && this._root.length && (this._root = u);
	}
	return this._x0 = r, this._y0 = i, this._z0 = a, this._x1 = o, this._y1 = s, this._z1 = c, this;
}, cn.data = function() {
	var e = [];
	return this.visit(function(t) {
		if (!t.length) do
			e.push(t.data);
		while (t = t.next);
	}), e;
}, cn.extent = function(e) {
	return arguments.length ? this.cover(+e[0][0], +e[0][1], +e[0][2]).cover(+e[1][0], +e[1][1], +e[1][2]) : isNaN(this._x0) ? void 0 : [[
		this._x0,
		this._y0,
		this._z0
	], [
		this._x1,
		this._y1,
		this._z1
	]];
}, cn.find = function(e, t, n, r) {
	var i, a = this._x0, o = this._y0, s = this._z0, c, l, u, d, f, p, m = this._x1, h = this._y1, g = this._z1, _ = [], v = this._root, y, b;
	for (v && _.push(new I(v, a, o, s, m, h, g)), r == null ? r = 1e400 : (a = e - r, o = t - r, s = n - r, m = e + r, h = t + r, g = n + r, r *= r); y = _.pop();) if (!(!(v = y.node) || (c = y.x0) > m || (l = y.y0) > h || (u = y.z0) > g || (d = y.x1) < a || (f = y.y1) < o || (p = y.z1) < s)) {
		if (v.length) {
			var x = (c + d) / 2, S = (l + f) / 2, C = (u + p) / 2;
			_.push(new I(v[7], x, S, C, d, f, p), new I(v[6], c, S, C, x, f, p), new I(v[5], x, l, C, d, S, p), new I(v[4], c, l, C, x, S, p), new I(v[3], x, S, u, d, f, C), new I(v[2], c, S, u, x, f, C), new I(v[1], x, l, u, d, S, C), new I(v[0], c, l, u, x, S, C)), (b = (n >= C) << 2 | (t >= S) << 1 | e >= x) && (y = _[_.length - 1], _[_.length - 1] = _[_.length - 1 - b], _[_.length - 1 - b] = y);
		} else {
			var w = e - +this._x.call(null, v.data), T = t - +this._y.call(null, v.data), E = n - +this._z.call(null, v.data), D = w * w + T * T + E * E;
			if (D < r) {
				var O = Math.sqrt(r = D);
				a = e - O, o = t - O, s = n - O, m = e + O, h = t + O, g = n + O, i = v.data;
			}
		}
	}
	return i;
}, cn.findAllWithinRadius = function(e, t, n, r) {
	let i = [], a = e - r, o = t - r, s = n - r, c = e + r, l = t + r, u = n + r;
	return this.visit((d, f, p, m, h, g, _) => {
		if (!d.length) do {
			let a = d.data;
			en(e, t, n, this._x(a), this._y(a), this._z(a)) <= r && i.push(a);
		} while (d = d.next);
		return f > c || p > l || m > u || h < a || g < o || _ < s;
	}), i;
}, cn.remove = function(e) {
	if (isNaN(f = +this._x.call(null, e)) || isNaN(p = +this._y.call(null, e)) || isNaN(m = +this._z.call(null, e))) return this;
	var t, n = this._root, r, i, a, o = this._x0, s = this._y0, c = this._z0, l = this._x1, u = this._y1, d = this._z1, f, p, m, h, g, _, v, y, b, x, S;
	if (!n) return this;
	if (n.length) for (;;) {
		if ((v = f >= (h = (o + l) / 2)) ? o = h : l = h, (y = p >= (g = (s + u) / 2)) ? s = g : u = g, (b = m >= (_ = (c + d) / 2)) ? c = _ : d = _, t = n, !(n = n[x = b << 2 | y << 1 | v])) return this;
		if (!n.length) break;
		(t[x + 1 & 7] || t[x + 2 & 7] || t[x + 3 & 7] || t[x + 4 & 7] || t[x + 5 & 7] || t[x + 6 & 7] || t[x + 7 & 7]) && (r = t, S = x);
	}
	for (; n.data !== e;) if (i = n, !(n = n.next)) return this;
	return (a = n.next) && delete n.next, i ? (a ? i.next = a : delete i.next, this) : t ? (a ? t[x] = a : delete t[x], (n = t[0] || t[1] || t[2] || t[3] || t[4] || t[5] || t[6] || t[7]) && n === (t[7] || t[6] || t[5] || t[4] || t[3] || t[2] || t[1] || t[0]) && !n.length && (r ? r[S] = n : this._root = n), this) : (this._root = a, this);
}, cn.removeAll = function(e) {
	for (var t = 0, n = e.length; t < n; ++t) this.remove(e[t]);
	return this;
}, cn.root = function() {
	return this._root;
}, cn.size = function() {
	var e = 0;
	return this.visit(function(t) {
		if (!t.length) do
			++e;
		while (t = t.next);
	}), e;
}, cn.visit = function(e) {
	var t = [], n, r = this._root, i, a, o, s, c, l, u;
	for (r && t.push(new I(r, this._x0, this._y0, this._z0, this._x1, this._y1, this._z1)); n = t.pop();) if (!e(r = n.node, a = n.x0, o = n.y0, s = n.z0, c = n.x1, l = n.y1, u = n.z1) && r.length) {
		var d = (a + c) / 2, f = (o + l) / 2, p = (s + u) / 2;
		(i = r[7]) && t.push(new I(i, d, f, p, c, l, u)), (i = r[6]) && t.push(new I(i, a, f, p, d, l, u)), (i = r[5]) && t.push(new I(i, d, o, p, c, f, u)), (i = r[4]) && t.push(new I(i, a, o, p, d, f, u)), (i = r[3]) && t.push(new I(i, d, f, s, c, l, p)), (i = r[2]) && t.push(new I(i, a, f, s, d, l, p)), (i = r[1]) && t.push(new I(i, d, o, s, c, f, p)), (i = r[0]) && t.push(new I(i, a, o, s, d, f, p));
	}
	return this;
}, cn.visitAfter = function(e) {
	var t = [], n = [], r;
	for (this._root && t.push(new I(this._root, this._x0, this._y0, this._z0, this._x1, this._y1, this._z1)); r = t.pop();) {
		var i = r.node;
		if (i.length) {
			var a, o = r.x0, s = r.y0, c = r.z0, l = r.x1, u = r.y1, d = r.z1, f = (o + l) / 2, p = (s + u) / 2, m = (c + d) / 2;
			(a = i[0]) && t.push(new I(a, o, s, c, f, p, m)), (a = i[1]) && t.push(new I(a, f, s, c, l, p, m)), (a = i[2]) && t.push(new I(a, o, p, c, f, u, m)), (a = i[3]) && t.push(new I(a, f, p, c, l, u, m)), (a = i[4]) && t.push(new I(a, o, s, m, f, p, d)), (a = i[5]) && t.push(new I(a, f, s, m, l, p, d)), (a = i[6]) && t.push(new I(a, o, p, m, f, u, d)), (a = i[7]) && t.push(new I(a, f, p, m, l, u, d));
		}
		n.push(r);
	}
	for (; r = n.pop();) e(r.node, r.x0, r.y0, r.z0, r.x1, r.y1, r.z1);
	return this;
}, cn.x = function(e) {
	return arguments.length ? (this._x = e, this) : this._x;
}, cn.y = function(e) {
	return arguments.length ? (this._y = e, this) : this._y;
}, cn.z = function(e) {
	return arguments.length ? (this._z = e, this) : this._z;
};
// node_modules/three-slippy-map-globe/dist/three-slippy-map-globe.mjs
function ln(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function un(e) {
	if (Array.isArray(e)) return e;
}
function dn(e) {
	if (Array.isArray(e)) return ln(e);
}
function fn(e, t, n) {
	if (typeof e == "function" ? e === t : e.has(t)) return arguments.length < 3 ? t : n;
	throw TypeError("Private element is not present on this object");
}
function pn(e) {
	if (e === void 0) throw ReferenceError("this hasn't been initialised - super() hasn't been called");
	return e;
}
function mn(e, t, n) {
	return t = Cn(t), An(e, Tn() ? Reflect.construct(t, [], Cn(e).constructor) : t.apply(e, n));
}
function hn(e, t) {
	if (t.has(e)) throw TypeError("Cannot initialize the same private elements twice on an object");
}
function gn(e, t) {
	if (!(e instanceof t)) throw TypeError("Cannot call a class as a function");
}
function L(e, t) {
	return e.get(fn(e, t));
}
function _n(e, t, n) {
	hn(e, t), t.set(e, n);
}
function vn(e, t, n) {
	return e.set(fn(e, t), n), n;
}
function yn(e, t) {
	hn(e, t), t.add(e);
}
function bn(e, t) {
	for (var n = 0; n < t.length; n++) {
		var r = t[n];
		r.enumerable = r.enumerable || !1, r.configurable = !0, "value" in r && (r.writable = !0), Object.defineProperty(e, Fn(r.key), r);
	}
}
function xn(e, t, n) {
	return t && bn(e.prototype, t), Object.defineProperty(e, "prototype", { writable: !1 }), e;
}
function Sn(e, t, n) {
	return (t = Fn(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function Cn(e) {
	return Cn = Object.setPrototypeOf ? Object.getPrototypeOf.bind() : function(e) {
		return e.__proto__ || Object.getPrototypeOf(e);
	}, Cn(e);
}
function wn(e, t) {
	if (typeof t != "function" && t !== null) throw TypeError("Super expression must either be null or a function");
	e.prototype = Object.create(t && t.prototype, { constructor: {
		value: e,
		writable: !0,
		configurable: !0
	} }), Object.defineProperty(e, "prototype", { writable: !1 }), t && jn(e, t);
}
function Tn() {
	try {
		var e = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
	} catch {}
	return (Tn = function() {
		return !!e;
	})();
}
function En(e) {
	if (typeof Symbol < "u" && e[Symbol.iterator] != null || e["@@iterator"] != null) return Array.from(e);
}
function Dn(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t !== 0) for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function On() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function kn() {
	throw TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function An(e, t) {
	if (t && (typeof t == "object" || typeof t == "function")) return t;
	if (t !== void 0) throw TypeError("Derived constructors may only return object or undefined");
	return pn(e);
}
function jn(e, t) {
	return jn = Object.setPrototypeOf ? Object.setPrototypeOf.bind() : function(e, t) {
		return e.__proto__ = t, e;
	}, jn(e, t);
}
function Mn(e, t) {
	return un(e) || Dn(e, t) || In(e, t) || On();
}
function Nn(e) {
	return dn(e) || En(e) || In(e) || kn();
}
function Pn(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t);
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return String(e);
}
function Fn(e) {
	var t = Pn(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function In(e, t) {
	if (e) {
		if (typeof e == "string") return ln(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? ln(e, t) : void 0;
	}
}
var Ln = function(e) {
	e instanceof Array ? e.forEach(Ln) : (e.map && e.map.dispose(), e.dispose());
}, Rn = function(e) {
	e.geometry && e.geometry.dispose(), e.material && Ln(e.material), e.texture && e.texture.dispose(), e.children && e.children.forEach(Rn);
};
function zn(e, t, n) {
	var r = (90 - e) * Math.PI / 180, i = (90 - t) * Math.PI / 180;
	return {
		x: n * Math.sin(r) * Math.cos(i),
		y: n * Math.cos(r),
		z: n * Math.sin(r) * Math.sin(i)
	};
}
function Bn(e) {
	var t = e.x, n = e.y, r = e.z, i = Math.sqrt(t * t + n * n + r * r), a = Math.acos(n / i), o = Math.atan2(r, t);
	return {
		lat: 90 - a * 180 / Math.PI,
		lng: 90 - o * 180 / Math.PI - (o < -Math.PI / 2 ? 360 : 0),
		r: i
	};
}
function Vn(e) {
	return e * Math.PI / 180;
}
var Hn = function(e) {
	return 1 - (Ce(0, (.5 - e) * Math.PI)[1] / Math.PI + 1) / 2;
}, Un = function(e) {
	return Math.max(0, Math.min(1, Hn(e)));
}, Wn = function(e) {
	return .5 - Ce.invert(0, (2 * (1 - e) - 1) * Math.PI)[1] / Math.PI;
}, Gn = function(e) {
	for (var t = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0, n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : 1, r = he().domain([1, 0]).range([t, n]).clamp(!0), i = he().domain([Un(t), Un(n)]).range([1, 0]).clamp(!0), a = function(e) {
		return i(Un(r(e)));
	}, o = e.array, s = 0, c = o.length; s < c; s += 2) o[s + 1] = a(o[s + 1]);
	e.needsUpdate = !0;
}, Kn = function(e, t, n, r) {
	var i = 2 ** e, a = Math.max(0, Math.min(i - 1, Math.floor((n + 180) * i / 360))), o = (90 - r) / 180;
	return t && (o = Math.max(0, Math.min(1, Hn(o)))), [a, Math.floor(o * i)];
}, qn = function(e, t) {
	for (var n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : 0, r = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : 0, i = arguments.length > 4 ? arguments[4] : void 0, a = arguments.length > 5 ? arguments[5] : void 0, o = [], s = 2 ** e, c = 360 / s, l = 180 / s, u = i === void 0 ? s - 1 : i, d = a === void 0 ? s - 1 : a, f = n, p = Math.min(s - 1, u); f <= p; f++) for (var m = r, h = Math.min(s - 1, d); m <= h; m++) {
		var g = m, _ = l;
		t && (g = m === 0 ? m : Wn(m / s) * s, _ = ((m + 1 === s ? m + 1 : Wn((m + 1) / s) * s) - g) * 180 / s);
		var v = -180 + (f + .5) * c, y = 90 - (g * 180 / s + _ / 2), b = _;
		o.push({
			x: f,
			y: m,
			lng: v,
			lat: y,
			latLen: b
		});
	}
	return o;
}, Jn = 6, Yn = 7, Xn = 3, Zn = 90, Qn = /*#__PURE__*/ new WeakMap(), $n = /*#__PURE__*/ new WeakMap(), er = /*#__PURE__*/ new WeakMap(), tr = /*#__PURE__*/ new WeakMap(), nr = /*#__PURE__*/ new WeakMap(), rr = /*#__PURE__*/ new WeakMap(), ir = /*#__PURE__*/ new WeakMap(), ar = /*#__PURE__*/ new WeakMap(), or = /*#__PURE__*/ new WeakSet(), sr = /*#__PURE__*/ function(e) {
	function t(e) {
		var n, r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {}, i = r.tileUrl, a = r.minLevel, o = a === void 0 ? 0 : a, s = r.maxLevel, c = s === void 0 ? 17 : s, l = r.mercatorProjection, u = l === void 0 || l;
		return gn(this, t), n = mn(this, t), yn(n, or), _n(n, Qn, void 0), _n(n, $n, void 0), _n(n, er, void 0), _n(n, tr, void 0), _n(n, nr, {}), _n(n, rr, void 0), _n(n, ir, void 0), _n(n, ar, void 0), Sn(n, "minLevel", void 0), Sn(n, "maxLevel", void 0), Sn(n, "thresholds", Nn(Array(30)).map(function(e, t) {
			return 8 / 2 ** t;
		})), Sn(n, "curvatureResolution", 5), Sn(n, "tileMargin", 0), Sn(n, "clearTiles", function() {
			Object.values(L(nr, n)).forEach(function(e) {
				e.forEach(function(e) {
					e.obj && (n.remove(e.obj), Rn(e.obj), delete e.obj);
				});
			}), vn(nr, n, {});
		}), vn(Qn, n, e), n.tileUrl = i, vn($n, n, u), n.minLevel = o, n.maxLevel = c, n.level = 0, n.add(vn(ar, n, new S(new se(L(Qn, n) * .99, 180, 90), new C({ color: 0 })))), L(ar, n).visible = !1, L(ar, n).material.polygonOffset = !0, L(ar, n).material.polygonOffsetUnits = 3, L(ar, n).material.polygonOffsetFactor = 1, n;
	}
	return wn(t, e), xn(t, [
		{
			key: "tileUrl",
			get: function() {
				return L(er, this);
			},
			set: function(e) {
				vn(er, this, e), this.updatePov(L(ir, this));
			}
		},
		{
			key: "level",
			get: function() {
				return L(tr, this);
			},
			set: function(e) {
				var t, n = this;
				L(nr, this)[e] || fn(or, this, cr).call(this, e);
				var r = L(tr, this);
				if (vn(tr, this, e), e !== r && r !== void 0) {
					if (L(ar, this).visible = e > 0, L(nr, this)[e].forEach(function(e) {
						return e.obj && (e.obj.material.depthWrite = !0);
					}), r < e && ((t = L(nr, this)[r]) == null || t.forEach(function(e) {
						return e.obj && (e.obj.material.depthWrite = !1);
					})), r > e) for (var i = e + 1; i <= r; i++) L(nr, this)[i] && L(nr, this)[i].forEach(function(e) {
						e.obj && (n.remove(e.obj), Rn(e.obj), delete e.obj);
					});
					fn(or, this, lr).call(this);
				}
			}
		},
		{
			key: "updatePov",
			value: function(e) {
				var t = this;
				if (e && e instanceof o) {
					vn(ir, this, e);
					var n;
					if (vn(rr, this, function(r) {
						if (!r.hullPnts) {
							var i = 360 / 2 ** t.level, a = r.lng, o = r.lat, s = r.latLen, c = a - i / 2, l = a + i / 2, u = o - s / 2, d = o + s / 2;
							r.hullPnts = [
								[o, a],
								[u, c],
								[d, c],
								[u, l],
								[d, l]
							].map(function(e) {
								var n = Mn(e, 2);
								return zn(n[0], n[1], L(Qn, t));
							}).map(function(e) {
								var t = e.x, n = e.y, r = e.z;
								return new fe(t, n, r);
							});
						}
						return n || (n = new g(), e.updateMatrix(), e.updateMatrixWorld(), n.setFromProjectionMatrix(new x().multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse))), r.hullPnts.some(function(e) {
							return n.containsPoint(e.clone().applyMatrix4(t.matrixWorld));
						});
					}), this.tileUrl) {
						var r = (e.position.clone().distanceTo(this.getWorldPosition(new fe())) - L(Qn, this)) / L(Qn, this), i = this.thresholds.findIndex(function(e) {
							return e && e <= r;
						});
						this.level = Math.min(this.maxLevel, Math.max(this.minLevel, i < 0 ? this.thresholds.length : i)), fn(or, this, lr).call(this);
					}
				}
			}
		}
	]);
}(_);
function cr(e) {
	var t = this;
	if (e > Yn) L(nr, this)[e] = [];
	else {
		var n = L(nr, this)[e] = qn(e, L($n, this));
		n.forEach(function(e) {
			return e.centroid = zn(e.lat, e.lng, L(Qn, t));
		}), n.octree = an().x(function(e) {
			return e.centroid.x;
		}).y(function(e) {
			return e.centroid.y;
		}).z(function(e) {
			return e.centroid.z;
		}).addAll(n);
	}
}
function lr() {
	var e = this;
	if (this.tileUrl && this.level !== void 0 && L(nr, this).hasOwnProperty(this.level) && !(!L(rr, this) && this.level > Jn)) {
		var t = L(nr, this)[this.level];
		if (L(ir, this)) {
			var n = this.worldToLocal(L(ir, this).position.clone());
			if (t.octree) {
				var r, i = this.worldToLocal(L(ir, this).position.clone()), a = (i.length() - L(Qn, this)) * Xn;
				t = (r = t.octree).findAllWithinRadius.apply(r, Nn(i).concat([a]));
			} else {
				var o = Bn(n), s = (o.r / L(Qn, this) - 1) * Zn, c = s / Math.cos(Vn(o.lat)), l = [o.lng - c, o.lng + c], u = [o.lat + s, o.lat - s], d = Mn(Kn(this.level, L($n, this), l[0], u[0]), 2), f = d[0], p = d[1], m = Mn(Kn(this.level, L($n, this), l[1], u[1]), 2), h = m[0], g = m[1];
				!t.record && (t.record = {});
				var _ = t.record;
				if (!_.hasOwnProperty(`${Math.round((f + h) / 2)}_${Math.round((p + g) / 2)}`)) t = qn(this.level, L($n, this), f, p, h, g).map(function(e) {
					var n = `${e.x}_${e.y}`;
					return _.hasOwnProperty(n) ? _[n] : (_[n] = e, t.push(e), e);
				});
				else {
					for (var v = [], y = f; y <= h; y++) for (var b = p; b <= g; b++) {
						var x = `${y}_${b}`;
						_.hasOwnProperty(x) || (_[x] = qn(this.level, L($n, this), y, b, y, b)[0], t.push(_[x])), v.push(_[x]);
					}
					t = v;
				}
			}
		}
		t.filter(function(e) {
			return !e.obj;
		}).filter(L(rr, this) || function() {
			return !0;
		}).forEach(function(t) {
			var n = t.x, r = t.y, i = t.lng, a = t.lat, o = t.latLen, s = 360 / 2 ** e.level;
			if (!t.obj) {
				var c = s * (1 - e.tileMargin), l = o * (1 - e.tileMargin), u = Vn(i), d = Vn(-a), f = new S(new se(L(Qn, e), Math.ceil(c / e.curvatureResolution), Math.ceil(l / e.curvatureResolution), Vn(90 - c / 2) + u, Vn(c), Vn(90 - l / 2) + d, Vn(l)), new w());
				if (L($n, e)) {
					var p = Mn([a + o / 2, a - o / 2].map(function(e) {
						return .5 - e / 180;
					}), 2), m = p[0], h = p[1];
					Gn(f.geometry.attributes.uv, m, h);
				}
				t.obj = f;
			}
			t.loading || (t.loading = !0, new ce().load(e.tileUrl(n, r, e.level), function(n) {
				var r = t.obj;
				r && (n.colorSpace = re, r.material.map = n, r.material.color = null, r.material.needsUpdate = !0, e.add(r)), t.loading = !1;
			}));
		});
	}
}
// node_modules/earcut/src/earcut.js
var ur = /* @__PURE__ */ new Set(), dr = !1;
function fr(e, t, n = 2) {
	let r = t && t.length, i = r ? t[0] * n : e.length;
	ur.size && ur.clear();
	let a = pr(e, 0, i, n, !0), o = [];
	if (!a || a.next === a.prev) return o;
	let s = 0, c = 0, l = 0;
	if (r && (a = xr(e, t, a, n)), e.length > 80 * n) {
		s = e[0], c = e[1];
		let t = s, r = c;
		for (let a = n; a < i; a += n) {
			let n = e[a], i = e[a + 1];
			n < s && (s = n), i < c && (c = i), n > t && (t = n), i > r && (r = i);
		}
		l = Math.max(t - s, r - c), l = l === 0 ? 0 : 32767 / l;
	}
	return hr(a, o, s, c, l), o;
}
function pr(e, t, n, r, i) {
	let a = null;
	if (i === ri(e, t, n, r) > 0) for (let i = t; i < n; i += r) a = ei(i / r | 0, e[i], e[i + 1], a);
	else for (let i = n - r; i >= t; i -= r) a = ei(i / r | 0, e[i], e[i + 1], a);
	return a && qr(a, a.next) && (ti(a), a = a.next), a;
}
function mr(e, t = e) {
	let n = t === e, r = e, i;
	do
		i = !1, r !== r.next && (ur.size === 0 || !ur.has(r)) && (qr(r, r.next) || z(r.prev, r, r.next) === 0) ? ((n || r === t) && (t = r.prev), dr = !0, ti(r), r = r.prev, i = !0) : (n || r !== t) && (r = r.next, i = !n);
	while (i || r !== t);
	return t;
}
function hr(e, t, n, r, i) {
	i && Br(e, n, r, i);
	let a = e, o = !1;
	for (; e.prev !== e.next;) {
		let s = e.prev, c = e.next;
		if (z(s, e, c) < 0 && (i ? _r(e, n, r, i) : gr(e))) t.push(s.i, e.i, c.i), ti(e), e = c, a = c;
		else if (e = c, e === a) {
			if (dr = !1, e = mr(e), dr) {
				a = e;
				continue;
			}
			if (!o) {
				e = vr(e, t), a = e, o = !0;
				continue;
			}
			yr(e, t, n, r, i);
			break;
		}
	}
}
function gr(e) {
	let t = e.prev, n = e, r = e.next, i = t.x, a = n.x, o = r.x, s = t.y, c = n.y, l = r.y, u = Math.min(i, a, o), d = Math.min(s, c, l), f = Math.max(i, a, o), p = Math.max(s, c, l), m = r.next;
	for (; m !== t;) {
		if (m.x >= u && m.x <= f && m.y >= d && m.y <= p && (i !== m.x || s !== m.y) && Gr(i, s, a, c, o, l, m.x, m.y) && z(m.prev, m, m.next) >= 0) return !1;
		m = m.next;
	}
	return !0;
}
function _r(e, t, n, r) {
	let i = e.prev, a = e, o = e.next, s = i.x, c = a.x, l = o.x, u = i.y, d = a.y, f = o.y, p = Math.min(s, c, l), m = Math.min(u, d, f), h = Math.max(s, c, l), g = Math.max(u, d, f), _ = Ur(p, m, t, n, r), v = Ur(h, g, t, n, r), y = e.prevZ;
	for (; y && y.z >= _;) {
		if (y.x >= p && y.x <= h && y.y >= m && y.y <= g && y !== o && (s !== y.x || u !== y.y) && Gr(s, u, c, d, l, f, y.x, y.y) && z(y.prev, y, y.next) >= 0) return !1;
		y = y.prevZ;
	}
	let b = e.nextZ;
	for (; b && b.z <= v;) {
		if (b.x >= p && b.x <= h && b.y >= m && b.y <= g && b !== o && (s !== b.x || u !== b.y) && Gr(s, u, c, d, l, f, b.x, b.y) && z(b.prev, b, b.next) >= 0) return !1;
		b = b.nextZ;
	}
	return !0;
}
function vr(e, t) {
	let n = e, r = !1;
	do {
		let i = n.prev, a = n.next.next;
		Jr(i, n, n.next, a, !1) && Zr(i, a) && Zr(a, i) && (t.push(i.i, n.i, a.i), ti(n), ti(n.next), n = e = a, r = !0), n = n.next;
	} while (n !== e);
	return r ? mr(n) : n;
}
function yr(e, t, n, r, i) {
	let a = e;
	do {
		let e = a.next.next;
		for (; e !== a.prev;) {
			if (a.i !== e.i && Kr(a, e)) {
				let o = $r(a, e);
				a = mr(a, a.next), o = mr(o, o.next), hr(a, t, n, r, i), hr(o, t, n, r, i);
				return;
			}
			e = e.next;
		}
		a = a.next;
	} while (a !== e);
}
var br = !1;
function xr(e, t, n, r) {
	let i = [];
	for (let n = 0, a = t.length; n < a; n++) {
		let o = pr(e, t[n] * r, n < a - 1 ? t[n + 1] * r : e.length, r, !1);
		o === o.next && ur.add(o), i.push(Wr(o));
	}
	i.sort(Sr), Or(e.length / r, t.length), kr(n, n), br = !0;
	for (let e = 0; e < i.length; e++) n = Cr(i[e], n);
	return br = !1, mr(n);
}
function Sr(e, t) {
	return e.x - t.x || e.y - t.y || (e.next.y - e.y) / (e.next.x - e.x) - (t.next.y - t.y) / (t.next.x - t.x);
}
function Cr(e, t) {
	let n = Nr(e, t);
	if (!n) return t;
	let r = $r(n, e);
	return kr(n, r.next.next), mr(r, r.next), mr(n, n.next);
}
var wr = 16, R = /* @__PURE__ */ new Float64Array(), Tr = 0, Er = [], Dr = [];
function Or(e, t) {
	let n = Math.ceil((e + 2 * t) / wr) + t + 2;
	R.length < n * 4 && (R = new Float64Array(n * 4)), Tr = 0;
}
function kr(e, t) {
	let n = e;
	do {
		let e = Tr++;
		Er[e] = n;
		let r = n.x, i = n.y, a = n.x, o = n.y, s = 0;
		do {
			let t = n.next;
			n.z = e, t.x < r && (r = t.x), t.x > a && (a = t.x), t.y < i && (i = t.y), t.y > o && (o = t.y), n = t;
		} while (++s < wr && n !== t);
		Dr[e] = n;
		let c = e * 4;
		R[c] = r, R[c + 1] = i, R[c + 2] = a, R[c + 3] = o;
	} while (n !== t);
}
function Ar(e, t) {
	let n = e.z * 4;
	t.x < R[n] && (R[n] = t.x), t.y < R[n + 1] && (R[n + 1] = t.y), t.x > R[n + 2] && (R[n + 2] = t.x), t.y > R[n + 3] && (R[n + 3] = t.y);
}
function jr(e) {
	let t = Dr[e];
	for (; t.prev.next !== t;) t = t.next;
	return Dr[e] = t, t;
}
function Mr(e) {
	let t = Er[e];
	for (; t.prev.next !== t;) t = t.next;
	return Er[e] = t, t;
}
function Nr(e, t) {
	let n = t, r = e.x, i = e.y, a = -1e400, o;
	if (qr(e, n)) return n;
	for (let t = 0, s = 0; t < Tr; t++, s += 4) {
		if (i < R[s + 1] || i > R[s + 3] || R[s] > r || R[s + 2] <= a) continue;
		let c = jr(t);
		n = Mr(t);
		do {
			if (n.prev.next === n) {
				if (qr(e, n.next)) return n.next;
				if (i <= n.y && i >= n.next.y && n.next.y !== n.y) {
					let e = n.x + (i - n.y) * (n.next.x - n.x) / (n.next.y - n.y);
					if (e <= r && e > a && (a = e, o = n.x < n.next.x ? n : n.next, e === r)) return o;
				}
			}
			n = n.next;
		} while (n !== c);
	}
	if (!o) return null;
	let s = o.x, c = o.y, l = Math.min(i, c), u = Math.max(i, c), d = 1e400;
	for (let t = 0, f = 0; t < Tr; t++, f += 4) {
		if (R[f + 2] < s || R[f] > r || R[f + 3] < l || R[f + 1] > u) continue;
		let p = jr(t);
		n = Mr(t);
		do {
			if (n.prev.next === n && r >= n.x && n.x >= s && r !== n.x && Gr(i < c ? r : a, i, s, c, i < c ? a : r, i, n.x, n.y)) {
				let t = Math.abs(i - n.y) / (r - n.x);
				(Zr(n, e) || n.y === i && n.next.y === i && n.next.x > r) && (t < d || t === d && (n.x > o.x || n.x === o.x && Pr(o, n))) && (o = n, d = t);
			}
			n = n.next;
		} while (n !== p);
	}
	return o;
}
function Pr(e, t) {
	return z(e.prev, e, t.prev) < 0 && z(t.next, e, e.next) < 0;
}
var Fr = [], Ir = [], Lr = /* @__PURE__ */ new Uint32Array(), Rr = /* @__PURE__ */ new Uint32Array(), zr = /* @__PURE__ */ new Uint32Array(256);
function Br(e, t, n, r) {
	let i = e, a = 0;
	do
		i.z = Ur(i.x, i.y, t, n, r), Fr[a++] = i, i = i.next;
	while (i !== e);
	Vr(a);
	let o = null;
	for (let e = 0; e < a; e++) {
		let t = Fr[e];
		t.prevZ = o, o && (o.nextZ = t), o = t;
	}
	o.nextZ = null, Fr.fill(null, 0, a), Ir.fill(null, 0, a);
}
function Vr(e) {
	if (e <= 32) for (let t = 1; t < e; t++) {
		let e = Fr[t], n = e.z, r = t - 1;
		for (; r >= 0 && Fr[r].z > n;) Fr[r + 1] = Fr[r], r--;
		Fr[r + 1] = e;
	}
	else {
		Lr.length < e && (Lr = new Uint32Array(e), Rr = new Uint32Array(e), Ir = Array(e));
		for (let t = 0; t < e; t++) Lr[t] = Fr[t].z;
		Hr(e, Fr, Lr, Ir, Rr, 0), Hr(e, Ir, Rr, Fr, Lr, 8), Hr(e, Fr, Lr, Ir, Rr, 16), Hr(e, Ir, Rr, Fr, Lr, 24);
	}
}
function Hr(e, t, n, r, i, a) {
	zr.fill(0);
	for (let t = 0; t < e; t++) zr[n[t] >>> a & 255]++;
	let o = 0;
	for (let e = 0; e < 256; e++) {
		let t = zr[e];
		zr[e] = o, o += t;
	}
	for (let o = 0; o < e; o++) {
		let e = n[o], s = zr[e >>> a & 255]++;
		r[s] = t[o], i[s] = e;
	}
}
function Ur(e, t, n, r, i) {
	return e = (e - n) * i | 0, t = (t - r) * i | 0, e = (e | e << 8) & 0xff00ff, e = (e | e << 4) & 0xf0f0f0f, e = (e | e << 2) & 858993459, e = (e | e << 1) & 0x55555555, t = (t | t << 8) & 0xff00ff, t = (t | t << 4) & 0xf0f0f0f, t = (t | t << 2) & 858993459, t = (t | t << 1) & 0x55555555, e | t << 1;
}
function Wr(e) {
	let t = e, n = e;
	do
		(t.x < n.x || t.x === n.x && t.y < n.y) && (n = t), t = t.next;
	while (t !== e);
	return n;
}
function Gr(e, t, n, r, i, a, o, s) {
	return (i - o) * (t - s) >= (e - o) * (a - s) && (e - o) * (r - s) >= (n - o) * (t - s) && (n - o) * (a - s) >= (i - o) * (r - s);
}
function Kr(e, t) {
	let n = qr(e, t) && z(e.prev, e, e.next) > 0 && z(t.prev, t, t.next) > 0;
	return e.next.i !== t.i && (n || Zr(e, t) && Zr(t, e) && (z(e.prev, e, t.prev) !== 0 || z(e, t.prev, t) !== 0)) && !Xr(e, t) && (n || Qr(e, t));
}
function z(e, t, n) {
	return (t.y - e.y) * (n.x - t.x) - (t.x - e.x) * (n.y - t.y);
}
function qr(e, t) {
	return e.x === t.x && e.y === t.y;
}
function Jr(e, t, n, r, i = !0) {
	let a = z(e, t, n), o = z(e, t, r), s = z(n, r, e), c = z(n, r, t);
	return (a > 0 && o < 0 || a < 0 && o > 0) && (s > 0 && c < 0 || s < 0 && c > 0) ? !0 : i ? !!(a === 0 && Yr(e, n, t) || o === 0 && Yr(e, r, t) || s === 0 && Yr(n, e, r) || c === 0 && Yr(n, t, r)) : !1;
}
function Yr(e, t, n) {
	return t.x <= Math.max(e.x, n.x) && t.x >= Math.min(e.x, n.x) && t.y <= Math.max(e.y, n.y) && t.y >= Math.min(e.y, n.y);
}
function Xr(e, t) {
	let n = Math.min(e.x, t.x), r = Math.max(e.x, t.x), i = Math.min(e.y, t.y), a = Math.max(e.y, t.y), o = e;
	do {
		let s = o.next;
		if (o.x > r && s.x > r || o.x < n && s.x < n || o.y > a && s.y > a || o.y < i && s.y < i) o = s;
		else {
			if (o.i !== e.i && s.i !== e.i && o.i !== t.i && s.i !== t.i && Jr(o, s, e, t)) return !0;
			o = s;
		}
	} while (o !== e);
	return !1;
}
function Zr(e, t) {
	return z(e.prev, e, e.next) < 0 ? z(e, t, e.next) >= 0 && z(e, e.prev, t) >= 0 : z(e, t, e.prev) < 0 || z(e, e.next, t) < 0;
}
function Qr(e, t) {
	let n = e, r = !1, i = (e.x + t.x) / 2, a = (e.y + t.y) / 2;
	do {
		let e = n.next;
		n.y > a != e.y > a && i < (e.x - n.x) * (a - n.y) / (e.y - n.y) + n.x && (r = !r), n = e;
	} while (n !== e);
	return r;
}
function $r(e, t) {
	let n = ni(e.i, e.x, e.y), r = ni(t.i, t.x, t.y), i = e.next, a = t.prev;
	return e.next = t, t.prev = e, n.next = i, i.prev = n, r.next = n, n.prev = r, a.next = r, r.prev = a, r;
}
function ei(e, t, n, r) {
	let i = ni(e, t, n);
	return r ? (i.next = r.next, i.prev = r, r.next.prev = i, r.next = i) : (i.prev = i, i.next = i), i;
}
function ti(e) {
	e.next.prev = e.prev, e.prev.next = e.next, e.prevZ && (e.prevZ.nextZ = e.nextZ), e.nextZ && (e.nextZ.prevZ = e.prevZ), br && Ar(e.prev, e.next);
}
function ni(e, t, n) {
	return {
		i: e,
		x: t,
		y: n,
		prev: null,
		next: null,
		z: 0,
		prevZ: null,
		nextZ: null
	};
}
function ri(e, t, n, r) {
	let i = 0;
	for (let a = t, o = n - r; a < n; a += r) i += (e[o] - e[a]) * (e[a + 1] + e[o + 1]), o = a;
	return i;
}
function ii(e) {
	let t = [], n = [], r = e[0][0].length, i = 0, a = 0;
	for (let o of e) {
		for (let e of o) for (let n = 0; n < r; n++) t.push(e[n]);
		a && (i += a, n.push(i)), a = o.length;
	}
	return {
		vertices: t,
		holes: n,
		dimensions: r
	};
}
// node_modules/three-geojson-geometry/dist/three-geojson-geometry.mjs
var ai = (e = [], t = 1) => {
	let n = [], r = null;
	return e.forEach((e) => {
		if (r) {
			let i = be(e, r) * 180 / Math.PI;
			if (i > t) {
				let a = Se(r, e), o = r.length > 2 || e.length > 2 ? Te(r[2] || 0, e[2] || 0) : null, s = o ? (e) => [...a(e), o(e)] : a, c = 1 / Math.ceil(i / t), l = c;
				for (; l < 1;) n.push(s(l)), l += c;
			}
		}
		n.push(r = e);
	}), n;
}, oi = typeof window < "u" && window.THREE ? window.THREE : {
	BufferGeometry: a,
	Float32BufferAttribute: h
}, si = new oi.BufferGeometry().setAttribute ? "setAttribute" : "addAttribute", ci = class extends oi.BufferGeometry {
	constructor(e, t = 1, n = 5) {
		super(), this.type = "GeoJsonGeometry", this.parameters = {
			geoJson: e,
			radius: t,
			resolution: n
		};
		let r = ({
			Point: s,
			MultiPoint: c,
			LineString: l,
			MultiLineString: u,
			Polygon: d,
			MultiPolygon: f
		}[e.type] || (() => []))(e.coordinates, t), i = [], a = [], o = 0;
		r.forEach((e) => {
			let t = i.length;
			li({
				indices: i,
				vertices: a
			}, e), this.addGroup(t, i.length - t, o++);
		}), i.length && this.setIndex(i), a.length && this[si]("position", new oi.Float32BufferAttribute(a, 3));
		function s(e, t) {
			return [{
				vertices: di(e[1], e[0], t + (e[2] || 0)),
				indices: []
			}];
		}
		function c(e, t) {
			let n = {
				vertices: [],
				indices: []
			};
			return e.map((e) => s(e, t)).forEach(([e]) => {
				li(n, e);
			}), [n];
		}
		function l(e, t) {
			let { vertices: r } = ii([ai(e, n).map(([e, n, r = 0]) => di(n, e, t + r))]), i = Math.round(r.length / 3), a = [];
			for (let e = 1; e < i; e++) a.push(e - 1, e);
			return [{
				vertices: r,
				indices: a
			}];
		}
		function u(e, t) {
			let n = {
				vertices: [],
				indices: []
			};
			return e.map((e) => l(e, t)).forEach(([e]) => {
				li(n, e);
			}), [n];
		}
		function d(e, t) {
			let { vertices: r, holes: i } = ii(e.map((e) => ai(e, n).map(([e, n, r = 0]) => di(n, e, t + r)))), a = i[0] || 1e400, o = r.slice(0, a * 3), s = r.slice(a * 3), c = new Set(i), l = Math.round(r.length / 3), u = [], d = [];
			for (let e = 1; e < l; e++) c.has(e) || (e < a ? u.push(e - 1, e) : d.push(e - 1 - a, e - a));
			let f = [{
				indices: u,
				vertices: o
			}];
			return i.length && f.push({
				indices: d,
				vertices: s
			}), f;
		}
		function f(e, t) {
			let n = {
				vertices: [],
				indices: []
			}, r = {
				vertices: [],
				indices: []
			};
			e.map((e) => d(e, t)).forEach(([e, t]) => {
				li(n, e), t && li(r, t);
			});
			let i = [n];
			return r.vertices.length && i.push(r), i;
		}
	}
	clone() {
		return new this.constructor(this.parameters.geoJson, this.parameters.radius, this.parameters.resolution).copy(this);
	}
};
function li(e, t) {
	let n = Math.round(e.vertices.length / 3);
	ui(e.vertices, t.vertices), ui(e.indices, t.indices.map((e) => e + n));
}
function ui(e, t) {
	for (let n of t) e.push(n);
}
function di(e, t, n = 0) {
	let r = (90 - e) * Math.PI / 180, i = (90 - t) * Math.PI / 180;
	return [
		n * Math.sin(r) * Math.cos(i),
		n * Math.cos(r),
		n * Math.sin(r) * Math.sin(i)
	];
}
// node_modules/accessor-fn/dist/accessor-fn.mjs
var B = (function(e) {
	return typeof e == "function" ? e : typeof e == "string" ? function(t) {
		return t[e];
	} : function(t) {
		return e;
	};
});
// node_modules/tinycolor2/esm/tinycolor.js
function fi(e) {
	"@babel/helpers - typeof";
	return fi = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? function(e) {
		return typeof e;
	} : function(e) {
		return e && typeof Symbol == "function" && e.constructor === Symbol && e !== Symbol.prototype ? "symbol" : typeof e;
	}, fi(e);
}
var pi = /^\s+/, mi = /\s+$/;
function V(e, t) {
	if (e ||= "", t ||= {}, e instanceof V) return e;
	if (!(this instanceof V)) return new V(e, t);
	var n = hi(e);
	this._originalInput = e, this._r = n.r, this._g = n.g, this._b = n.b, this._a = n.a, this._roundA = Math.round(100 * this._a) / 100, this._format = t.format || n.format, this._gradientType = t.gradientType, this._r < 1 && (this._r = Math.round(this._r)), this._g < 1 && (this._g = Math.round(this._g)), this._b < 1 && (this._b = Math.round(this._b)), this._ok = n.ok;
}
V.prototype = {
	isDark: function() {
		return this.getBrightness() < 128;
	},
	isLight: function() {
		return !this.isDark();
	},
	isValid: function() {
		return this._ok;
	},
	getOriginalInput: function() {
		return this._originalInput;
	},
	getFormat: function() {
		return this._format;
	},
	getAlpha: function() {
		return this._a;
	},
	getBrightness: function() {
		var e = this.toRgb();
		return (e.r * 299 + e.g * 587 + e.b * 114) / 1e3;
	},
	getLuminance: function() {
		var e = this.toRgb(), t = e.r / 255, n = e.g / 255, r = e.b / 255, i = t <= .03928 ? t / 12.92 : ((t + .055) / 1.055) ** 2.4, a = n <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4, o = r <= .03928 ? r / 12.92 : ((r + .055) / 1.055) ** 2.4;
		return .2126 * i + .7152 * a + .0722 * o;
	},
	setAlpha: function(e) {
		return this._a = zi(e), this._roundA = Math.round(100 * this._a) / 100, this;
	},
	toHsv: function() {
		var e = yi(this._r, this._g, this._b);
		return {
			h: e.h * 360,
			s: e.s,
			v: e.v,
			a: this._a
		};
	},
	toHsvString: function() {
		var e = yi(this._r, this._g, this._b), t = Math.round(e.h * 360), n = Math.round(e.s * 100), r = Math.round(e.v * 100);
		return this._a == 1 ? "hsv(" + t + ", " + n + "%, " + r + "%)" : "hsva(" + t + ", " + n + "%, " + r + "%, " + this._roundA + ")";
	},
	toHsl: function() {
		var e = _i(this._r, this._g, this._b);
		return {
			h: e.h * 360,
			s: e.s,
			l: e.l,
			a: this._a
		};
	},
	toHslString: function() {
		var e = _i(this._r, this._g, this._b), t = Math.round(e.h * 360), n = Math.round(e.s * 100), r = Math.round(e.l * 100);
		return this._a == 1 ? "hsl(" + t + ", " + n + "%, " + r + "%)" : "hsla(" + t + ", " + n + "%, " + r + "%, " + this._roundA + ")";
	},
	toHex: function(e) {
		return xi(this._r, this._g, this._b, e);
	},
	toHexString: function(e) {
		return "#" + this.toHex(e);
	},
	toHex8: function(e) {
		return Si(this._r, this._g, this._b, this._a, e);
	},
	toHex8String: function(e) {
		return "#" + this.toHex8(e);
	},
	toRgb: function() {
		return {
			r: Math.round(this._r),
			g: Math.round(this._g),
			b: Math.round(this._b),
			a: this._a
		};
	},
	toRgbString: function() {
		return this._a == 1 ? "rgb(" + Math.round(this._r) + ", " + Math.round(this._g) + ", " + Math.round(this._b) + ")" : "rgba(" + Math.round(this._r) + ", " + Math.round(this._g) + ", " + Math.round(this._b) + ", " + this._roundA + ")";
	},
	toPercentageRgb: function() {
		return {
			r: Math.round(H(this._r, 255) * 100) + "%",
			g: Math.round(H(this._g, 255) * 100) + "%",
			b: Math.round(H(this._b, 255) * 100) + "%",
			a: this._a
		};
	},
	toPercentageRgbString: function() {
		return this._a == 1 ? "rgb(" + Math.round(H(this._r, 255) * 100) + "%, " + Math.round(H(this._g, 255) * 100) + "%, " + Math.round(H(this._b, 255) * 100) + "%)" : "rgba(" + Math.round(H(this._r, 255) * 100) + "%, " + Math.round(H(this._g, 255) * 100) + "%, " + Math.round(H(this._b, 255) * 100) + "%, " + this._roundA + ")";
	},
	toName: function() {
		return this._a === 0 ? "transparent" : this._a < 1 ? !1 : Li[xi(this._r, this._g, this._b, !0)] || !1;
	},
	toFilter: function(e) {
		var t = "#" + Ci(this._r, this._g, this._b, this._a), n = t, r = this._gradientType ? "GradientType = 1, " : "";
		if (e) {
			var i = V(e);
			n = "#" + Ci(i._r, i._g, i._b, i._a);
		}
		return "progid:DXImageTransform.Microsoft.gradient(" + r + "startColorstr=" + t + ",endColorstr=" + n + ")";
	},
	toString: function(e) {
		var t = !!e;
		e ||= this._format;
		var n = !1, r = this._a < 1 && this._a >= 0;
		return !t && r && (e === "hex" || e === "hex6" || e === "hex3" || e === "hex4" || e === "hex8" || e === "name") ? e === "name" && this._a === 0 ? this.toName() : this.toRgbString() : (e === "rgb" && (n = this.toRgbString()), e === "prgb" && (n = this.toPercentageRgbString()), (e === "hex" || e === "hex6") && (n = this.toHexString()), e === "hex3" && (n = this.toHexString(!0)), e === "hex4" && (n = this.toHex8String(!0)), e === "hex8" && (n = this.toHex8String()), e === "name" && (n = this.toName()), e === "hsl" && (n = this.toHslString()), e === "hsv" && (n = this.toHsvString()), n || this.toHexString());
	},
	clone: function() {
		return V(this.toString());
	},
	_applyModification: function(e, t) {
		var n = e.apply(null, [this].concat([].slice.call(t)));
		return this._r = n._r, this._g = n._g, this._b = n._b, this.setAlpha(n._a), this;
	},
	lighten: function() {
		return this._applyModification(Di, arguments);
	},
	brighten: function() {
		return this._applyModification(Oi, arguments);
	},
	darken: function() {
		return this._applyModification(ki, arguments);
	},
	desaturate: function() {
		return this._applyModification(wi, arguments);
	},
	saturate: function() {
		return this._applyModification(Ti, arguments);
	},
	greyscale: function() {
		return this._applyModification(Ei, arguments);
	},
	spin: function() {
		return this._applyModification(Ai, arguments);
	},
	_applyCombination: function(e, t) {
		return e.apply(null, [this].concat([].slice.call(t)));
	},
	analogous: function() {
		return this._applyCombination(Pi, arguments);
	},
	complement: function() {
		return this._applyCombination(ji, arguments);
	},
	monochromatic: function() {
		return this._applyCombination(Fi, arguments);
	},
	splitcomplement: function() {
		return this._applyCombination(Ni, arguments);
	},
	triad: function() {
		return this._applyCombination(Mi, [3]);
	},
	tetrad: function() {
		return this._applyCombination(Mi, [4]);
	}
}, V.fromRatio = function(e, t) {
	if (fi(e) == "object") {
		var n = {};
		for (var r in e) e.hasOwnProperty(r) && (n[r] = r === "a" ? e[r] : Gi(e[r]));
		e = n;
	}
	return V(e, t);
};
function hi(e) {
	var t = {
		r: 0,
		g: 0,
		b: 0
	}, n = 1, r = null, i = null, a = null, o = !1, s = !1;
	return typeof e == "string" && (e = Xi(e)), fi(e) == "object" && (Yi(e.r) && Yi(e.g) && Yi(e.b) ? (t = gi(e.r, e.g, e.b), o = !0, s = String(e.r).substr(-1) === "%" ? "prgb" : "rgb") : Yi(e.h) && Yi(e.s) && Yi(e.v) ? (r = Gi(e.s), i = Gi(e.v), t = bi(e.h, r, i), o = !0, s = "hsv") : Yi(e.h) && Yi(e.s) && Yi(e.l) && (r = Gi(e.s), a = Gi(e.l), t = vi(e.h, r, a), o = !0, s = "hsl"), e.hasOwnProperty("a") && (n = e.a)), n = zi(n), {
		ok: o,
		format: e.format || s,
		r: Math.min(255, Math.max(t.r, 0)),
		g: Math.min(255, Math.max(t.g, 0)),
		b: Math.min(255, Math.max(t.b, 0)),
		a: n
	};
}
function gi(e, t, n) {
	return {
		r: H(e, 255) * 255,
		g: H(t, 255) * 255,
		b: H(n, 255) * 255
	};
}
function _i(e, t, n) {
	e = H(e, 255), t = H(t, 255), n = H(n, 255);
	var r = Math.max(e, t, n), i = Math.min(e, t, n), a, o, s = (r + i) / 2;
	if (r == i) a = o = 0;
	else {
		var c = r - i;
		switch (o = s > .5 ? c / (2 - r - i) : c / (r + i), r) {
			case e:
				a = (t - n) / c + (t < n ? 6 : 0);
				break;
			case t:
				a = (n - e) / c + 2;
				break;
			case n: a = (e - t) / c + 4;
		}
		a /= 6;
	}
	return {
		h: a,
		s: o,
		l: s
	};
}
function vi(e, t, n) {
	var r, i, a;
	e = H(e, 360), t = H(t, 100), n = H(n, 100);
	function o(e, t, n) {
		return n < 0 && (n += 1), n > 1 && --n, n < 1 / 6 ? e + (t - e) * 6 * n : n < .5 ? t : n < 2 / 3 ? e + (t - e) * (2 / 3 - n) * 6 : e;
	}
	if (t === 0) r = i = a = n;
	else {
		var s = n < .5 ? n * (1 + t) : n + t - n * t, c = 2 * n - s;
		r = o(c, s, e + 1 / 3), i = o(c, s, e), a = o(c, s, e - 1 / 3);
	}
	return {
		r: r * 255,
		g: i * 255,
		b: a * 255
	};
}
function yi(e, t, n) {
	e = H(e, 255), t = H(t, 255), n = H(n, 255);
	var r = Math.max(e, t, n), i = Math.min(e, t, n), a, o, s = r, c = r - i;
	if (o = r === 0 ? 0 : c / r, r == i) a = 0;
	else {
		switch (r) {
			case e:
				a = (t - n) / c + (t < n ? 6 : 0);
				break;
			case t:
				a = (n - e) / c + 2;
				break;
			case n: a = (e - t) / c + 4;
		}
		a /= 6;
	}
	return {
		h: a,
		s: o,
		v: s
	};
}
function bi(e, t, n) {
	e = H(e, 360) * 6, t = H(t, 100), n = H(n, 100);
	var r = Math.floor(e), i = e - r, a = n * (1 - t), o = n * (1 - i * t), s = n * (1 - (1 - i) * t), c = r % 6, l = [
		n,
		o,
		a,
		a,
		s,
		n
	][c], u = [
		s,
		n,
		n,
		o,
		a,
		a
	][c], d = [
		a,
		a,
		s,
		n,
		n,
		o
	][c];
	return {
		r: l * 255,
		g: u * 255,
		b: d * 255
	};
}
function xi(e, t, n, r) {
	var i = [
		Wi(Math.round(e).toString(16)),
		Wi(Math.round(t).toString(16)),
		Wi(Math.round(n).toString(16))
	];
	return r && i[0].charAt(0) == i[0].charAt(1) && i[1].charAt(0) == i[1].charAt(1) && i[2].charAt(0) == i[2].charAt(1) ? i[0].charAt(0) + i[1].charAt(0) + i[2].charAt(0) : i.join("");
}
function Si(e, t, n, r, i) {
	var a = [
		Wi(Math.round(e).toString(16)),
		Wi(Math.round(t).toString(16)),
		Wi(Math.round(n).toString(16)),
		Wi(Ki(r))
	];
	return i && a[0].charAt(0) == a[0].charAt(1) && a[1].charAt(0) == a[1].charAt(1) && a[2].charAt(0) == a[2].charAt(1) && a[3].charAt(0) == a[3].charAt(1) ? a[0].charAt(0) + a[1].charAt(0) + a[2].charAt(0) + a[3].charAt(0) : a.join("");
}
function Ci(e, t, n, r) {
	return [
		Wi(Ki(r)),
		Wi(Math.round(e).toString(16)),
		Wi(Math.round(t).toString(16)),
		Wi(Math.round(n).toString(16))
	].join("");
}
V.equals = function(e, t) {
	return !e || !t ? !1 : V(e).toRgbString() == V(t).toRgbString();
}, V.random = function() {
	return V.fromRatio({
		r: Math.random(),
		g: Math.random(),
		b: Math.random()
	});
};
function wi(e, t) {
	t = t === 0 ? 0 : t || 10;
	var n = V(e).toHsl();
	return n.s -= t / 100, n.s = Bi(n.s), V(n);
}
function Ti(e, t) {
	t = t === 0 ? 0 : t || 10;
	var n = V(e).toHsl();
	return n.s += t / 100, n.s = Bi(n.s), V(n);
}
function Ei(e) {
	return V(e).desaturate(100);
}
function Di(e, t) {
	t = t === 0 ? 0 : t || 10;
	var n = V(e).toHsl();
	return n.l += t / 100, n.l = Bi(n.l), V(n);
}
function Oi(e, t) {
	t = t === 0 ? 0 : t || 10;
	var n = V(e).toRgb();
	return n.r = Math.max(0, Math.min(255, n.r - Math.round(255 * -(t / 100)))), n.g = Math.max(0, Math.min(255, n.g - Math.round(255 * -(t / 100)))), n.b = Math.max(0, Math.min(255, n.b - Math.round(255 * -(t / 100)))), V(n);
}
function ki(e, t) {
	t = t === 0 ? 0 : t || 10;
	var n = V(e).toHsl();
	return n.l -= t / 100, n.l = Bi(n.l), V(n);
}
function Ai(e, t) {
	var n = V(e).toHsl(), r = (n.h + t) % 360;
	return n.h = r < 0 ? 360 + r : r, V(n);
}
function ji(e) {
	var t = V(e).toHsl();
	return t.h = (t.h + 180) % 360, V(t);
}
function Mi(e, t) {
	if (isNaN(t) || t <= 0) throw Error("Argument to polyad must be a positive number");
	for (var n = V(e).toHsl(), r = [V(e)], i = 360 / t, a = 1; a < t; a++) r.push(V({
		h: (n.h + a * i) % 360,
		s: n.s,
		l: n.l
	}));
	return r;
}
function Ni(e) {
	var t = V(e).toHsl(), n = t.h;
	return [
		V(e),
		V({
			h: (n + 72) % 360,
			s: t.s,
			l: t.l
		}),
		V({
			h: (n + 216) % 360,
			s: t.s,
			l: t.l
		})
	];
}
function Pi(e, t, n) {
	t ||= 6, n ||= 30;
	var r = V(e).toHsl(), i = 360 / n, a = [V(e)];
	for (r.h = (r.h - (i * t >> 1) + 720) % 360; --t;) r.h = (r.h + i) % 360, a.push(V(r));
	return a;
}
function Fi(e, t) {
	t ||= 6;
	for (var n = V(e).toHsv(), r = n.h, i = n.s, a = n.v, o = [], s = 1 / t; t--;) o.push(V({
		h: r,
		s: i,
		v: a
	})), a = (a + s) % 1;
	return o;
}
V.mix = function(e, t, n) {
	n = n === 0 ? 0 : n || 50;
	var r = V(e).toRgb(), i = V(t).toRgb(), a = n / 100;
	return V({
		r: (i.r - r.r) * a + r.r,
		g: (i.g - r.g) * a + r.g,
		b: (i.b - r.b) * a + r.b,
		a: (i.a - r.a) * a + r.a
	});
}, V.readability = function(e, t) {
	var n = V(e), r = V(t);
	return (Math.max(n.getLuminance(), r.getLuminance()) + .05) / (Math.min(n.getLuminance(), r.getLuminance()) + .05);
}, V.isReadable = function(e, t, n) {
	var r = V.readability(e, t), i, a = !1;
	switch (i = Zi(n), i.level + i.size) {
		case "AAsmall":
		case "AAAlarge":
			a = r >= 4.5;
			break;
		case "AAlarge":
			a = r >= 3;
			break;
		case "AAAsmall": a = r >= 7;
	}
	return a;
}, V.mostReadable = function(e, t, n) {
	var r = null, i = 0, a, o, s, c;
	n ||= {}, o = n.includeFallbackColors, s = n.level, c = n.size;
	for (var l = 0; l < t.length; l++) a = V.readability(e, t[l]), a > i && (i = a, r = V(t[l]));
	return V.isReadable(e, r, {
		level: s,
		size: c
	}) || !o ? r : (n.includeFallbackColors = !1, V.mostReadable(e, ["#fff", "#000"], n));
};
var Ii = V.names = {
	aliceblue: "f0f8ff",
	antiquewhite: "faebd7",
	aqua: "0ff",
	aquamarine: "7fffd4",
	azure: "f0ffff",
	beige: "f5f5dc",
	bisque: "ffe4c4",
	black: "000",
	blanchedalmond: "ffebcd",
	blue: "00f",
	blueviolet: "8a2be2",
	brown: "a52a2a",
	burlywood: "deb887",
	burntsienna: "ea7e5d",
	cadetblue: "5f9ea0",
	chartreuse: "7fff00",
	chocolate: "d2691e",
	coral: "ff7f50",
	cornflowerblue: "6495ed",
	cornsilk: "fff8dc",
	crimson: "dc143c",
	cyan: "0ff",
	darkblue: "00008b",
	darkcyan: "008b8b",
	darkgoldenrod: "b8860b",
	darkgray: "a9a9a9",
	darkgreen: "006400",
	darkgrey: "a9a9a9",
	darkkhaki: "bdb76b",
	darkmagenta: "8b008b",
	darkolivegreen: "556b2f",
	darkorange: "ff8c00",
	darkorchid: "9932cc",
	darkred: "8b0000",
	darksalmon: "e9967a",
	darkseagreen: "8fbc8f",
	darkslateblue: "483d8b",
	darkslategray: "2f4f4f",
	darkslategrey: "2f4f4f",
	darkturquoise: "00ced1",
	darkviolet: "9400d3",
	deeppink: "ff1493",
	deepskyblue: "00bfff",
	dimgray: "696969",
	dimgrey: "696969",
	dodgerblue: "1e90ff",
	firebrick: "b22222",
	floralwhite: "fffaf0",
	forestgreen: "228b22",
	fuchsia: "f0f",
	gainsboro: "dcdcdc",
	ghostwhite: "f8f8ff",
	gold: "ffd700",
	goldenrod: "daa520",
	gray: "808080",
	green: "008000",
	greenyellow: "adff2f",
	grey: "808080",
	honeydew: "f0fff0",
	hotpink: "ff69b4",
	indianred: "cd5c5c",
	indigo: "4b0082",
	ivory: "fffff0",
	khaki: "f0e68c",
	lavender: "e6e6fa",
	lavenderblush: "fff0f5",
	lawngreen: "7cfc00",
	lemonchiffon: "fffacd",
	lightblue: "add8e6",
	lightcoral: "f08080",
	lightcyan: "e0ffff",
	lightgoldenrodyellow: "fafad2",
	lightgray: "d3d3d3",
	lightgreen: "90ee90",
	lightgrey: "d3d3d3",
	lightpink: "ffb6c1",
	lightsalmon: "ffa07a",
	lightseagreen: "20b2aa",
	lightskyblue: "87cefa",
	lightslategray: "789",
	lightslategrey: "789",
	lightsteelblue: "b0c4de",
	lightyellow: "ffffe0",
	lime: "0f0",
	limegreen: "32cd32",
	linen: "faf0e6",
	magenta: "f0f",
	maroon: "800000",
	mediumaquamarine: "66cdaa",
	mediumblue: "0000cd",
	mediumorchid: "ba55d3",
	mediumpurple: "9370db",
	mediumseagreen: "3cb371",
	mediumslateblue: "7b68ee",
	mediumspringgreen: "00fa9a",
	mediumturquoise: "48d1cc",
	mediumvioletred: "c71585",
	midnightblue: "191970",
	mintcream: "f5fffa",
	mistyrose: "ffe4e1",
	moccasin: "ffe4b5",
	navajowhite: "ffdead",
	navy: "000080",
	oldlace: "fdf5e6",
	olive: "808000",
	olivedrab: "6b8e23",
	orange: "ffa500",
	orangered: "ff4500",
	orchid: "da70d6",
	palegoldenrod: "eee8aa",
	palegreen: "98fb98",
	paleturquoise: "afeeee",
	palevioletred: "db7093",
	papayawhip: "ffefd5",
	peachpuff: "ffdab9",
	peru: "cd853f",
	pink: "ffc0cb",
	plum: "dda0dd",
	powderblue: "b0e0e6",
	purple: "800080",
	rebeccapurple: "663399",
	red: "f00",
	rosybrown: "bc8f8f",
	royalblue: "4169e1",
	saddlebrown: "8b4513",
	salmon: "fa8072",
	sandybrown: "f4a460",
	seagreen: "2e8b57",
	seashell: "fff5ee",
	sienna: "a0522d",
	silver: "c0c0c0",
	skyblue: "87ceeb",
	slateblue: "6a5acd",
	slategray: "708090",
	slategrey: "708090",
	snow: "fffafa",
	springgreen: "00ff7f",
	steelblue: "4682b4",
	tan: "d2b48c",
	teal: "008080",
	thistle: "d8bfd8",
	tomato: "ff6347",
	turquoise: "40e0d0",
	violet: "ee82ee",
	wheat: "f5deb3",
	white: "fff",
	whitesmoke: "f5f5f5",
	yellow: "ff0",
	yellowgreen: "9acd32"
}, Li = V.hexNames = Ri(Ii);
function Ri(e) {
	var t = {};
	for (var n in e) e.hasOwnProperty(n) && (t[e[n]] = n);
	return t;
}
function zi(e) {
	return e = parseFloat(e), (isNaN(e) || e < 0 || e > 1) && (e = 1), e;
}
function H(e, t) {
	Hi(e) && (e = "100%");
	var n = Ui(e);
	return e = Math.min(t, Math.max(0, parseFloat(e))), n && (e = parseInt(e * t, 10) / 100), Math.abs(e - t) < 1e-6 ? 1 : e % t / parseFloat(t);
}
function Bi(e) {
	return Math.min(1, Math.max(0, e));
}
function Vi(e) {
	return parseInt(e, 16);
}
function Hi(e) {
	return typeof e == "string" && e.indexOf(".") != -1 && parseFloat(e) === 1;
}
function Ui(e) {
	return typeof e == "string" && e.indexOf("%") != -1;
}
function Wi(e) {
	return e.length == 1 ? "0" + e : "" + e;
}
function Gi(e) {
	return e <= 1 && (e = e * 100 + "%"), e;
}
function Ki(e) {
	return Math.round(parseFloat(e) * 255).toString(16);
}
function qi(e) {
	return Vi(e) / 255;
}
var Ji = function() {
	var e = "(?:[-\\+]?\\d*\\.\\d+%?)|(?:[-\\+]?\\d+%?)", t = "[\\s|\\(]+(" + e + ")[,|\\s]+(" + e + ")[,|\\s]+(" + e + ")\\s*\\)?", n = "[\\s|\\(]+(" + e + ")[,|\\s]+(" + e + ")[,|\\s]+(" + e + ")[,|\\s]+(" + e + ")\\s*\\)?";
	return {
		CSS_UNIT: new RegExp(e),
		rgb: RegExp("rgb" + t),
		rgba: RegExp("rgba" + n),
		hsl: RegExp("hsl" + t),
		hsla: RegExp("hsla" + n),
		hsv: RegExp("hsv" + t),
		hsva: RegExp("hsva" + n),
		hex3: /^#?([0-9a-fA-F]{1})([0-9a-fA-F]{1})([0-9a-fA-F]{1})$/,
		hex6: /^#?([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/,
		hex4: /^#?([0-9a-fA-F]{1})([0-9a-fA-F]{1})([0-9a-fA-F]{1})([0-9a-fA-F]{1})$/,
		hex8: /^#?([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/
	};
}();
function Yi(e) {
	return !!Ji.CSS_UNIT.exec(e);
}
function Xi(e) {
	e = e.replace(pi, "").replace(mi, "").toLowerCase();
	var t = !1;
	if (Ii[e]) e = Ii[e], t = !0;
	else if (e == "transparent") return {
		r: 0,
		g: 0,
		b: 0,
		a: 0,
		format: "name"
	};
	var n;
	return (n = Ji.rgb.exec(e)) ? {
		r: n[1],
		g: n[2],
		b: n[3]
	} : (n = Ji.rgba.exec(e)) ? {
		r: n[1],
		g: n[2],
		b: n[3],
		a: n[4]
	} : (n = Ji.hsl.exec(e)) ? {
		h: n[1],
		s: n[2],
		l: n[3]
	} : (n = Ji.hsla.exec(e)) ? {
		h: n[1],
		s: n[2],
		l: n[3],
		a: n[4]
	} : (n = Ji.hsv.exec(e)) ? {
		h: n[1],
		s: n[2],
		v: n[3]
	} : (n = Ji.hsva.exec(e)) ? {
		h: n[1],
		s: n[2],
		v: n[3],
		a: n[4]
	} : (n = Ji.hex8.exec(e)) ? {
		r: Vi(n[1]),
		g: Vi(n[2]),
		b: Vi(n[3]),
		a: qi(n[4]),
		format: t ? "name" : "hex8"
	} : (n = Ji.hex6.exec(e)) ? {
		r: Vi(n[1]),
		g: Vi(n[2]),
		b: Vi(n[3]),
		format: t ? "name" : "hex"
	} : (n = Ji.hex4.exec(e)) ? {
		r: Vi(n[1] + "" + n[1]),
		g: Vi(n[2] + "" + n[2]),
		b: Vi(n[3] + "" + n[3]),
		a: qi(n[4] + "" + n[4]),
		format: t ? "name" : "hex8"
	} : (n = Ji.hex3.exec(e)) ? {
		r: Vi(n[1] + "" + n[1]),
		g: Vi(n[2] + "" + n[2]),
		b: Vi(n[3] + "" + n[3]),
		format: t ? "name" : "hex"
	} : !1;
}
function Zi(e) {
	var t, n;
	return e ||= {
		level: "AA",
		size: "small"
	}, t = (e.level || "AA").toUpperCase(), n = (e.size || "small").toLowerCase(), t !== "AA" && t !== "AAA" && (t = "AA"), n !== "small" && n !== "large" && (n = "small"), {
		level: t,
		size: n
	};
}
// node_modules/data-bind-mapper/dist/data-bind-mapper.mjs
function Qi(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function $i(e) {
	if (Array.isArray(e)) return e;
}
function ea(e) {
	if (Array.isArray(e)) return Qi(e);
}
function ta(e, t, n) {
	if (typeof e == "function" ? e === t : e.has(t)) return arguments.length < 3 ? t : n;
	throw TypeError("Private element is not present on this object");
}
function na(e, t) {
	if (t.has(e)) throw TypeError("Cannot initialize the same private elements twice on an object");
}
function ra(e, t) {
	if (!(e instanceof t)) throw TypeError("Cannot call a class as a function");
}
function ia(e, t) {
	return e.get(ta(e, t));
}
function aa(e, t, n) {
	na(e, t), t.set(e, n);
}
function oa(e, t, n) {
	return e.set(ta(e, t), n), n;
}
function sa(e, t) {
	for (var n = 0; n < t.length; n++) {
		var r = t[n];
		r.enumerable = r.enumerable || !1, r.configurable = !0, "value" in r && (r.writable = !0), Object.defineProperty(e, ga(r.key), r);
	}
}
function ca(e, t, n) {
	return t && sa(e.prototype, t), Object.defineProperty(e, "prototype", { writable: !1 }), e;
}
function la(e) {
	if (typeof Symbol < "u" && e[Symbol.iterator] != null || e["@@iterator"] != null) return Array.from(e);
}
function ua(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t !== 0) for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function da() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function fa() {
	throw TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function pa(e, t) {
	return $i(e) || ua(e, t) || _a(e, t) || da();
}
function ma(e) {
	return ea(e) || la(e) || _a(e) || fa();
}
function ha(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t);
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return String(e);
}
function ga(e) {
	var t = ha(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function _a(e, t) {
	if (e) {
		if (typeof e == "string") return Qi(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Qi(e, t) : void 0;
	}
}
var va = /*#__PURE__*/ new WeakMap(), ya = /*#__PURE__*/ new WeakMap(), ba = /*#__PURE__*/ new WeakMap(), xa = /*#__PURE__*/ new WeakMap(), Sa = /*#__PURE__*/ new WeakMap(), Ca = /*#__PURE__*/ new WeakMap(), wa = /*#__PURE__*/ function() {
	function e() {
		ra(this, e), aa(this, va, /* @__PURE__ */ new Map()), aa(this, ya, /* @__PURE__ */ new Map()), aa(this, ba, function(e) {
			return e;
		}), aa(this, xa, function() {
			return {};
		}), aa(this, Sa, function() {}), aa(this, Ca, function() {});
	}
	return ca(e, [
		{
			key: "getObj",
			value: function(e) {
				return ia(va, this).get(ia(ba, this).call(this, e));
			}
		},
		{
			key: "getData",
			value: function(e) {
				return ia(ya, this).get(e);
			}
		},
		{
			key: "entries",
			value: function() {
				return ma(ia(ya, this).entries()).map(function(e) {
					var t = pa(e, 2), n = t[0];
					return [t[1], n];
				});
			}
		},
		{
			key: "id",
			value: function(e) {
				return oa(ba, this, B(e)), this;
			}
		},
		{
			key: "onCreateObj",
			value: function(e) {
				return oa(xa, this, e), this;
			}
		},
		{
			key: "onUpdateObj",
			value: function(e) {
				return oa(Sa, this, e), this;
			}
		},
		{
			key: "onRemoveObj",
			value: function(e) {
				return oa(Ca, this, e), this;
			}
		},
		{
			key: "digest",
			value: function(e) {
				var t = this;
				e.filter(function(e) {
					return !ia(va, t).has(ia(ba, t).call(t, e));
				}).forEach(function(e) {
					var n = ia(xa, t).call(t, e);
					ia(va, t).set(ia(ba, t).call(t, e), n), ia(ya, t).set(n, e);
				});
				var n = new Map(e.map(function(e) {
					return [ia(ba, t).call(t, e), e];
				}));
				return ia(va, this).forEach(function(e, r) {
					n.has(r) ? ia(Sa, t).call(t, e, n.get(r)) : (ia(Ca, t).call(t, e, r), ia(va, t).delete(r), ia(ya, t).delete(e));
				}), this;
			}
		},
		{
			key: "clear",
			value: function() {
				return this.digest([]), this;
			}
		}
	]);
}(), Ta = /* @__PURE__ */ rt((/* @__PURE__ */ et(((e, t, n) => {
	var r;
	(function(n, i) {
		typeof e == "object" && typeof t == "object" ? t.exports = i() : typeof r == "function" && r.amd ? r("FrameTicker", [], i) : typeof e == "object" ? e.FrameTicker = i() : n.FrameTicker = i();
	})(n, function() {
		return function(e) {
			function t(r) {
				if (n[r]) return n[r].exports;
				var i = n[r] = {
					exports: {},
					id: r,
					loaded: !1
				};
				return e[r].call(i.exports, i, i.exports, t), i.loaded = !0, i.exports;
			}
			var n = {};
			return t.m = e, t.c = n, t.p = "", t(0);
		}([function(e, t, n) {
			var r = n(1), i = function() {
				function e(e, t, n) {
					e === void 0 && (e = NaN), t === void 0 && (t = NaN), n === void 0 && (n = !1), this._minFPS = t, this._maxFPS = e, this._timeScale = 1, this._currentTick = 0, this._currentTime = 0, this._tickDeltaTime = 0, this._isRunning = !1, this._maxInterval = isNaN(this._minFPS) ? NaN : 1e3 / this._minFPS, this._minInterval = isNaN(this._maxFPS) ? NaN : 1e3 / this._maxFPS, this._onResume = new r.default(), this._onPause = new r.default(), this._onTick = new r.default(), this._onTickOncePerFrame = new r.default(), n || this.resume();
				}
				return e.prototype.updateOnce = function(e) {
					e(this.currentTimeSeconds, this.tickDeltaTimeSeconds, this.currentTick);
				}, e.prototype.resume = function() {
					this._isRunning || (this._isRunning = !0, this._lastTimeUpdated = this.getTimer(), this._onResume.dispatch(), this.animateOnce());
				}, e.prototype.pause = function() {
					this._isRunning && (this._isRunning = !1, this._onPause.dispatch(), window.cancelAnimationFrame(this._animationFrameHandle));
				}, e.prototype.dispose = function() {
					this.pause(), this._onResume.removeAll(), this._onPause.removeAll(), this._onTick.removeAll();
				}, Object.defineProperty(e.prototype, "currentTick", {
					get: function() {
						return this._currentTick;
					},
					enumerable: !0,
					configurable: !0
				}), Object.defineProperty(e.prototype, "currentTimeSeconds", {
					get: function() {
						return this._currentTime / 1e3;
					},
					enumerable: !0,
					configurable: !0
				}), Object.defineProperty(e.prototype, "tickDeltaTimeSeconds", {
					get: function() {
						return this._tickDeltaTime / 1e3;
					},
					enumerable: !0,
					configurable: !0
				}), Object.defineProperty(e.prototype, "timeScale", {
					get: function() {
						return this._timeScale;
					},
					set: function(e) {
						this._timeScale !== e && (this._timeScale = e);
					},
					enumerable: !0,
					configurable: !0
				}), Object.defineProperty(e.prototype, "onResume", {
					get: function() {
						return this._onResume;
					},
					enumerable: !0,
					configurable: !0
				}), Object.defineProperty(e.prototype, "onPause", {
					get: function() {
						return this._onPause;
					},
					enumerable: !0,
					configurable: !0
				}), Object.defineProperty(e.prototype, "onTick", {
					get: function() {
						return this._onTick;
					},
					enumerable: !0,
					configurable: !0
				}), Object.defineProperty(e.prototype, "onTickOncePerFrame", {
					get: function() {
						return this._onTickOncePerFrame;
					},
					enumerable: !0,
					configurable: !0
				}), Object.defineProperty(e.prototype, "isRunning", {
					get: function() {
						return this._isRunning;
					},
					enumerable: !0,
					configurable: !0
				}), e.prototype.animateOnce = function() {
					var e = this;
					this._animationFrameHandle = window.requestAnimationFrame(function() {
						return e.onFrame();
					});
				}, e.prototype.onFrame = function() {
					if (this._now = this.getTimer(), this._frameDeltaTime = this._now - this._lastTimeUpdated, isNaN(this._minInterval) || this._frameDeltaTime >= this._minInterval) {
						if (isNaN(this._maxInterval)) this.update(this._frameDeltaTime * this._timeScale, !0), this._lastTimeUpdated = this._now;
						else for (this._interval = Math.min(this._frameDeltaTime, this._maxInterval); this._now >= this._lastTimeUpdated + this._interval;) this.update(this._interval * this._timeScale, this._now <= this._lastTimeUpdated + 2 * this._maxInterval), this._lastTimeUpdated += this._interval;
					}
					this._isRunning && this.animateOnce();
				}, e.prototype.update = function(e, t) {
					t === void 0 && (t = !0), this._currentTick++, this._currentTime += e, this._tickDeltaTime = e, this._onTick.dispatch(this.currentTimeSeconds, this.tickDeltaTimeSeconds, this.currentTick), t && this._onTickOncePerFrame.dispatch(this.currentTimeSeconds, this.tickDeltaTimeSeconds, this.currentTick);
				}, e.prototype.getTimer = function() {
					return Date.now();
				}, e;
			}();
			Object.defineProperty(t, "__esModule", { value: !0 }), t.default = i;
		}, function(e, t, n) {
			(function(t, n) {
				e.exports = n();
			})(this, function() {
				return function(e) {
					function t(r) {
						if (n[r]) return n[r].exports;
						var i = n[r] = {
							exports: {},
							id: r,
							loaded: !1
						};
						return e[r].call(i.exports, i, i.exports, t), i.loaded = !0, i.exports;
					}
					var n = {};
					return t.m = e, t.c = n, t.p = "", t(0);
				}([function(e, t) {
					var n = function() {
						function e() {
							this.functions = [];
						}
						return e.prototype.add = function(e) {
							return this.functions.indexOf(e) === -1 && (this.functions.push(e), !0);
						}, e.prototype.remove = function(e) {
							var t = this.functions.indexOf(e);
							return t > -1 && (this.functions.splice(t, 1), !0);
						}, e.prototype.removeAll = function() {
							return this.functions.length > 0 && (this.functions.length = 0, !0);
						}, e.prototype.dispatch = function() {
							var e = [...arguments];
							this.functions.concat().forEach(function(t) {
								t.apply(void 0, e);
							});
						}, Object.defineProperty(e.prototype, "numItems", {
							get: function() {
								return this.functions.length;
							},
							enumerable: !0,
							configurable: !0
						}), e;
					}();
					Object.defineProperty(t, "__esModule", { value: !0 }), t.default = n;
				}]);
			});
		}]);
	});
})))(), 1), Ea = 11102230246251565e-32, Da = 0x8000001, Oa = 3.000000000000001 * Ea;
function ka(e, t, n, r, i) {
	let a, o, s, c, l = t[0], u = r[0], d = 0, f = 0;
	u > l == u > -l ? (a = l, l = t[++d]) : (a = u, u = r[++f]);
	let p = 0;
	if (d < e && f < n) for (u > l == u > -l ? (o = l + a, s = a - (o - l), l = t[++d]) : (o = u + a, s = a - (o - u), u = r[++f]), a = o, s !== 0 && (i[p++] = s); d < e && f < n;) u > l == u > -l ? (o = a + l, c = o - a, s = a - (o - c) + (l - c), l = t[++d]) : (o = a + u, c = o - a, s = a - (o - c) + (u - c), u = r[++f]), a = o, s !== 0 && (i[p++] = s);
	for (; d < e;) o = a + l, c = o - a, s = a - (o - c) + (l - c), l = t[++d], a = o, s !== 0 && (i[p++] = s);
	for (; f < n;) o = a + u, c = o - a, s = a - (o - c) + (u - c), u = r[++f], a = o, s !== 0 && (i[p++] = s);
	return (a !== 0 || p === 0) && (i[p++] = a), p;
}
function Aa(e, t) {
	let n = t[0];
	for (let r = 1; r < e; r++) n += t[r];
	return n;
}
function U(e) {
	return new Float64Array(e);
}
// node_modules/robust-predicates/esm/orient2d.js
var ja = (3 + 16 * Ea) * Ea, Ma = (2 + 12 * Ea) * Ea, Na = (9 + 64 * Ea) * Ea * Ea, Pa = U(4), Fa = U(8), Ia = U(12), La = U(16), Ra = U(4);
function za(e, t, n, r, i, a, o) {
	let s, c, l, u, d, f, p, m, h, g, _, v, y, b, x, S, C, w, T = e - i, E = n - i, D = t - a, O = r - a;
	b = T * O, f = Da * T, p = f - (f - T), m = T - p, f = Da * O, h = f - (f - O), g = O - h, x = m * g - (b - p * h - m * h - p * g), S = D * E, f = Da * D, p = f - (f - D), m = D - p, f = Da * E, h = f - (f - E), g = E - h, C = m * g - (S - p * h - m * h - p * g), _ = x - C, d = x - _, Pa[0] = x - (_ + d) + (d - C), v = b + _, d = v - b, y = b - (v - d) + (_ - d), _ = y - S, d = y - _, Pa[1] = y - (_ + d) + (d - S), w = v + _, d = w - v, Pa[2] = v - (w - d) + (_ - d), Pa[3] = w;
	let k = Aa(4, Pa), ee = Ma * o;
	if (k >= ee || -k >= ee || (d = e - T, s = e - (T + d) + (d - i), d = n - E, l = n - (E + d) + (d - i), d = t - D, c = t - (D + d) + (d - a), d = r - O, u = r - (O + d) + (d - a), s === 0 && c === 0 && l === 0 && u === 0) || (ee = Na * o + Oa * Math.abs(k), k += T * u + O * s - (D * l + E * c), k >= ee || -k >= ee)) return k;
	b = s * O, f = Da * s, p = f - (f - s), m = s - p, f = Da * O, h = f - (f - O), g = O - h, x = m * g - (b - p * h - m * h - p * g), S = c * E, f = Da * c, p = f - (f - c), m = c - p, f = Da * E, h = f - (f - E), g = E - h, C = m * g - (S - p * h - m * h - p * g), _ = x - C, d = x - _, Ra[0] = x - (_ + d) + (d - C), v = b + _, d = v - b, y = b - (v - d) + (_ - d), _ = y - S, d = y - _, Ra[1] = y - (_ + d) + (d - S), w = v + _, d = w - v, Ra[2] = v - (w - d) + (_ - d), Ra[3] = w;
	let te = ka(4, Pa, 4, Ra, Fa);
	b = T * u, f = Da * T, p = f - (f - T), m = T - p, f = Da * u, h = f - (f - u), g = u - h, x = m * g - (b - p * h - m * h - p * g), S = D * l, f = Da * D, p = f - (f - D), m = D - p, f = Da * l, h = f - (f - l), g = l - h, C = m * g - (S - p * h - m * h - p * g), _ = x - C, d = x - _, Ra[0] = x - (_ + d) + (d - C), v = b + _, d = v - b, y = b - (v - d) + (_ - d), _ = y - S, d = y - _, Ra[1] = y - (_ + d) + (d - S), w = v + _, d = w - v, Ra[2] = v - (w - d) + (_ - d), Ra[3] = w;
	let ne = ka(te, Fa, 4, Ra, Ia);
	return b = s * u, f = Da * s, p = f - (f - s), m = s - p, f = Da * u, h = f - (f - u), g = u - h, x = m * g - (b - p * h - m * h - p * g), S = c * l, f = Da * c, p = f - (f - c), m = c - p, f = Da * l, h = f - (f - l), g = l - h, C = m * g - (S - p * h - m * h - p * g), _ = x - C, d = x - _, Ra[0] = x - (_ + d) + (d - C), v = b + _, d = v - b, y = b - (v - d) + (_ - d), _ = y - S, d = y - _, Ra[1] = y - (_ + d) + (d - S), w = v + _, d = w - v, Ra[2] = v - (w - d) + (_ - d), Ra[3] = w, La[ka(ne, Ia, 4, Ra, La) - 1];
}
function Ba(e, t, n, r, i, a) {
	let o = (t - a) * (n - i), s = (e - i) * (r - a), c = o - s, l = Math.abs(o + s);
	return Math.abs(c) >= ja * l ? c : -za(e, t, n, r, i, a, l);
}
U(4), U(4), U(4), U(4), U(4), U(4), U(4), U(4), U(4), U(8), U(8), U(8), U(4), U(8), U(8), U(16), U(12), U(192), U(192), U(4), U(4), U(4), U(4), U(4), U(4), U(4), U(4), U(8), U(8), U(8), U(8), U(8), U(8), U(8), U(8), U(8), U(4), U(4), U(4), U(8), U(16), U(16), U(16), U(32), U(32), U(48), U(64), U(1152), U(1152), U(4), U(4), U(4), U(4), U(4), U(4), U(4), U(4), U(4), U(4), U(24), U(24), U(24), U(24), U(24), U(24), U(24), U(24), U(24), U(24), U(1152), U(1152), U(1152), U(1152), U(1152), U(2304), U(2304), U(3456), U(5760), U(8), U(8), U(8), U(16), U(24), U(48), U(48), U(96), U(192), U(384), U(384), U(384), U(768), U(96), U(96), U(96), U(1152);
// node_modules/delaunator/index.js
var Va = 2 ** -52, Ha = /* @__PURE__ */ new Uint32Array(512), Ua = class e {
	static from(t, n = Za, r = Qa) {
		let i = t.length, a = new Float64Array(i * 2);
		for (let e = 0; e < i; e++) {
			let i = t[e];
			a[2 * e] = n(i), a[2 * e + 1] = r(i);
		}
		return new e(a);
	}
	constructor(e) {
		let t = e.length >> 1;
		if (t > 0 && typeof e[0] != "number") throw Error("Expected coords to contain numbers.");
		this.coords = e;
		let n = Math.max(2 * t - 5, 0);
		this._triangles = new Uint32Array(n * 3), this._halfedges = new Int32Array(n * 3), this._hashSize = Math.ceil(Math.sqrt(t)), this._hullPrev = new Uint32Array(t), this._hullNext = new Uint32Array(t), this._hullTri = new Uint32Array(t), this._hullHash = new Int32Array(this._hashSize), this._ids = new Uint32Array(t), this._dists = new Float64Array(t), this.trianglesLen = 0, this._cx = 0, this._cy = 0, this._hullStart = 0, this.hull = this._triangles, this.triangles = this._triangles, this.halfedges = this._halfedges, this.update();
	}
	update() {
		let { coords: e, _hullPrev: t, _hullNext: n, _hullTri: r, _hullHash: i } = this, a = e.length >> 1, o = 1e400, s = 1e400, c = -1e400, l = -1e400;
		for (let t = 0; t < a; t++) {
			let n = e[2 * t], r = e[2 * t + 1];
			n < o && (o = n), r < s && (s = r), n > c && (c = n), r > l && (l = r), this._ids[t] = t;
		}
		let u = (o + c) / 2, d = (s + l) / 2, f = 0, p = 0, m = 0;
		for (let t = 0, n = 1e400; t < a; t++) {
			let r = Ga(u, d, e[2 * t], e[2 * t + 1]);
			r < n && (f = t, n = r);
		}
		let h = e[2 * f], g = e[2 * f + 1];
		for (let t = 0, n = 1e400; t < a; t++) {
			if (t === f) continue;
			let r = Ga(h, g, e[2 * t], e[2 * t + 1]);
			r < n && r > 0 && (p = t, n = r);
		}
		let _ = e[2 * p], v = e[2 * p + 1], y = 1e400;
		for (let t = 0; t < a; t++) {
			if (t === f || t === p) continue;
			let n = qa(h, g, _, v, e[2 * t], e[2 * t + 1]);
			n < y && (m = t, y = n);
		}
		let b = e[2 * m], x = e[2 * m + 1];
		if (y === 1e400) {
			for (let t = 0; t < a; t++) this._dists[t] = e[2 * t] - e[0] || e[2 * t + 1] - e[1];
			Ya(this._ids, this._dists, 0, a - 1);
			let t = new Uint32Array(a), n = 0;
			for (let e = 0, r = -1e400; e < a; e++) {
				let i = this._ids[e], a = this._dists[i];
				a > r && (t[n++] = i, r = a);
			}
			this.hull = t.subarray(0, n), this.triangles = /* @__PURE__ */ new Uint32Array(), this.halfedges = /* @__PURE__ */ new Int32Array();
			return;
		}
		if (Ba(h, g, _, v, b, x) < 0) {
			let e = p, t = _, n = v;
			p = m, _ = b, v = x, m = e, b = t, x = n;
		}
		let S = Ja(h, g, _, v, b, x);
		this._cx = S.x, this._cy = S.y;
		for (let t = 0; t < a; t++) this._dists[t] = Ga(e[2 * t], e[2 * t + 1], S.x, S.y);
		Ya(this._ids, this._dists, 0, a - 1), this._hullStart = f;
		let C = 3;
		n[f] = t[m] = p, n[p] = t[f] = m, n[m] = t[p] = f, r[f] = 0, r[p] = 1, r[m] = 2, i.fill(-1), i[this._hashKey(h, g)] = f, i[this._hashKey(_, v)] = p, i[this._hashKey(b, x)] = m, this.trianglesLen = 0, this._addTriangle(f, p, m, -1, -1, -1);
		for (let a = 0, o = 0, s = 0; a < this._ids.length; a++) {
			let c = this._ids[a], l = e[2 * c], u = e[2 * c + 1];
			if (a > 0 && Math.abs(l - o) <= Va && Math.abs(u - s) <= Va || (o = l, s = u, c === f || c === p || c === m)) continue;
			let d = 0;
			for (let e = 0, t = this._hashKey(l, u); e < this._hashSize && (d = i[(t + e) % this._hashSize], d === -1 || d === n[d]); e++);
			d = t[d];
			let h = d, g;
			for (; g = n[h], Ba(l, u, e[2 * h], e[2 * h + 1], e[2 * g], e[2 * g + 1]) >= 0;) if (h = g, h === d) {
				h = -1;
				break;
			}
			if (h === -1) continue;
			let _ = this._addTriangle(h, c, n[h], -1, -1, r[h]);
			r[c] = this._legalize(_ + 2), r[h] = _, C++;
			let v = n[h];
			for (; g = n[v], Ba(l, u, e[2 * v], e[2 * v + 1], e[2 * g], e[2 * g + 1]) < 0;) _ = this._addTriangle(v, c, g, r[c], -1, r[v]), r[c] = this._legalize(_ + 2), n[v] = v, C--, v = g;
			if (h === d) for (; g = t[h], Ba(l, u, e[2 * g], e[2 * g + 1], e[2 * h], e[2 * h + 1]) < 0;) _ = this._addTriangle(g, c, h, -1, r[h], r[g]), this._legalize(_ + 2), r[g] = _, n[h] = h, C--, h = g;
			this._hullStart = t[c] = h, n[h] = t[v] = c, n[c] = v, i[this._hashKey(l, u)] = c, i[this._hashKey(e[2 * h], e[2 * h + 1])] = h;
		}
		this.hull = new Uint32Array(C);
		for (let e = 0, t = this._hullStart; e < C; e++) this.hull[e] = t, t = n[t];
		this.triangles = this._triangles.subarray(0, this.trianglesLen), this.halfedges = this._halfedges.subarray(0, this.trianglesLen);
	}
	_hashKey(e, t) {
		return Math.floor(Wa(e - this._cx, t - this._cy) * this._hashSize) % this._hashSize;
	}
	_legalize(e) {
		let { _triangles: t, _halfedges: n, coords: r } = this, i = 0, a = 0;
		for (;;) {
			let o = n[e], s = e - e % 3;
			if (a = s + (e + 2) % 3, o === -1) {
				if (i === 0) break;
				e = Ha[--i];
				continue;
			}
			let c = o - o % 3, l = s + (e + 1) % 3, u = c + (o + 2) % 3, d = t[a], f = t[e], p = t[l], m = t[u];
			if (Ka(r[2 * d], r[2 * d + 1], r[2 * f], r[2 * f + 1], r[2 * p], r[2 * p + 1], r[2 * m], r[2 * m + 1])) {
				t[e] = m, t[o] = d;
				let r = n[u];
				if (r === -1) {
					let t = this._hullStart;
					do {
						if (this._hullTri[t] === u) {
							this._hullTri[t] = e;
							break;
						}
						t = this._hullPrev[t];
					} while (t !== this._hullStart);
				}
				this._link(e, r), this._link(o, n[a]), this._link(a, u);
				let s = c + (o + 1) % 3;
				i < Ha.length && (Ha[i++] = s);
			} else {
				if (i === 0) break;
				e = Ha[--i];
			}
		}
		return a;
	}
	_link(e, t) {
		this._halfedges[e] = t, t !== -1 && (this._halfedges[t] = e);
	}
	_addTriangle(e, t, n, r, i, a) {
		let o = this.trianglesLen;
		return this._triangles[o] = e, this._triangles[o + 1] = t, this._triangles[o + 2] = n, this._link(o, r), this._link(o + 1, i), this._link(o + 2, a), this.trianglesLen += 3, o;
	}
};
function Wa(e, t) {
	let n = e / (Math.abs(e) + Math.abs(t));
	return (t > 0 ? 3 - n : 1 + n) / 4;
}
function Ga(e, t, n, r) {
	let i = e - n, a = t - r;
	return i * i + a * a;
}
function Ka(e, t, n, r, i, a, o, s) {
	let c = e - o, l = t - s, u = n - o, d = r - s, f = i - o, p = a - s, m = c * c + l * l, h = u * u + d * d, g = f * f + p * p;
	return c * (d * g - h * p) - l * (u * g - h * f) + m * (u * p - d * f) < 0;
}
function qa(e, t, n, r, i, a) {
	let o = n - e, s = r - t, c = i - e, l = a - t, u = o * o + s * s, d = c * c + l * l, f = .5 / (o * l - s * c), p = (l * u - s * d) * f, m = (o * d - c * u) * f;
	return p * p + m * m;
}
function Ja(e, t, n, r, i, a) {
	let o = n - e, s = r - t, c = i - e, l = a - t, u = o * o + s * s, d = c * c + l * l, f = .5 / (o * l - s * c);
	return {
		x: e + (l * u - s * d) * f,
		y: t + (o * d - c * u) * f
	};
}
function Ya(e, t, n, r) {
	if (r - n <= 20) for (let i = n + 1; i <= r; i++) {
		let r = e[i], a = t[r], o = i - 1;
		for (; o >= n && t[e[o]] > a;) e[o + 1] = e[o--];
		e[o + 1] = r;
	}
	else {
		let i = n + r >> 1, a = n + 1, o = r;
		Xa(e, i, a), t[e[n]] > t[e[r]] && Xa(e, n, r), t[e[a]] > t[e[r]] && Xa(e, a, r), t[e[n]] > t[e[a]] && Xa(e, n, a);
		let s = e[a], c = t[s];
		for (;;) {
			do
				a++;
			while (t[e[a]] < c);
			do
				o--;
			while (t[e[o]] > c);
			if (o < a) break;
			Xa(e, a, o);
		}
		e[n + 1] = e[o], e[o] = s, r - a + 1 >= o - n ? (Ya(e, t, a, r), Ya(e, t, n, o - 1)) : (Ya(e, t, n, o - 1), Ya(e, t, a, r));
	}
}
function Xa(e, t, n) {
	let r = e[t];
	e[t] = e[n], e[n] = r;
}
function Za(e) {
	return e[0];
}
function Qa(e) {
	return e[1];
}
// node_modules/point-in-polygon-hao/dist/esm/index.js
function $a(e, t) {
	var n, r, i = 0, a, o, s, c, l, u, d, f = e[0], p = e[1], m = t.length;
	for (n = 0; n < m; n++) {
		r = 0;
		var h = t[n], g = h.length - 1;
		if (u = h[0], u[0] !== h[g][0] && u[1] !== h[g][1]) throw Error("First and last coordinates in a ring must be the same");
		for (o = u[0] - f, s = u[1] - p; r < g; r++) {
			if (d = h[r + 1], c = d[0] - f, l = d[1] - p, s === 0 && l === 0) {
				if (c <= 0 && o >= 0 || o <= 0 && c >= 0) return 0;
			} else if (l >= 0 && s <= 0 || l <= 0 && s >= 0) {
				if (a = Ba(o, c, s, l, 0, 0), a === 0) return 0;
				(a > 0 && l > 0 && s <= 0 || a < 0 && l <= 0 && s > 0) && i++;
			}
			u = d, s = l, o = c;
		}
	}
	return i % 2 != 0;
}
// node_modules/@turf/invariant/dist/esm/index.js
function eo(e) {
	if (!e) throw Error("coord is required");
	if (!Array.isArray(e)) {
		if (e.type === "Feature" && e.geometry !== null && e.geometry.type === "Point") return [...e.geometry.coordinates];
		if (e.type === "Point") return [...e.coordinates];
	}
	if (Array.isArray(e) && e.length >= 2 && !Array.isArray(e[0]) && !Array.isArray(e[1])) return [...e];
	throw Error("coord must be GeoJSON Point or an Array of numbers");
}
function to(e) {
	return e.type === "Feature" ? e.geometry : e;
}
// node_modules/@turf/boolean-point-in-polygon/dist/esm/index.js
function no(e, t, n = {}) {
	if (!e) throw Error("point is required");
	if (!t) throw Error("polygon is required");
	let r = eo(e), i = to(t), a = i.type, o = t.bbox, s = i.coordinates;
	if (o && ro(r, o) === !1) return !1;
	a === "Polygon" && (s = [s]);
	for (var c = 0; c < s.length; ++c) {
		let e = $a(r, s[c]);
		if (e === 0 && !n.ignoreBoundary || e) return !0;
	}
	return !1;
}
function ro(e, t) {
	return t[0] <= e[0] && t[1] <= e[1] && t[2] >= e[0] && t[3] >= e[1];
}
var io = no, ao = Math.PI, oo = ao / 2;
ao / 4, ao * 2;
var so = 180 / ao, co = ao / 180, lo = Math.atan2, uo = Math.cos, fo = Math.max, po = Math.min, mo = Math.sin, ho = Math.sign || function(e) {
	return e > 0 ? 1 : e < 0 ? -1 : 0;
}, go = Math.sqrt;
function _o(e) {
	return e > 1 ? oo : e < -1 ? -oo : Math.asin(e);
}
// node_modules/d3-geo-voronoi/src/cartesian.js
function vo(e, t) {
	return e[0] * t[0] + e[1] * t[1] + e[2] * t[2];
}
function yo(e, t) {
	return [
		e[1] * t[2] - e[2] * t[1],
		e[2] * t[0] - e[0] * t[2],
		e[0] * t[1] - e[1] * t[0]
	];
}
function bo(e, t) {
	return [
		e[0] + t[0],
		e[1] + t[1],
		e[2] + t[2]
	];
}
function xo(e) {
	var t = go(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]);
	return [
		e[0] / t,
		e[1] / t,
		e[2] / t
	];
}
// node_modules/d3-geo-voronoi/src/delaunay.js
function So(e) {
	return [lo(e[1], e[0]) * so, _o(fo(-1, po(1, e[2]))) * so];
}
function Co(e) {
	let t = e[0] * co, n = e[1] * co, r = uo(n);
	return [
		r * uo(t),
		r * mo(t),
		mo(n)
	];
}
function wo(e) {
	return e = e.map((e) => Co(e)), vo(e[0], yo(e[2], e[1]));
}
function To(e) {
	let t = Do(e), n = ko(t), r = Oo(n, e), i = jo(n, e.length), a = Eo(i, e), { polygons: o, centers: s } = Mo(Ao(n, e), n, e);
	return {
		delaunay: t,
		edges: r,
		triangles: n,
		centers: s,
		neighbors: i,
		polygons: o,
		mesh: Po(o),
		hull: Io(n, e),
		urquhart: Fo(r, n),
		find: a
	};
}
function Eo(e, t) {
	function n(e, t) {
		let n = e[0] - t[0], r = e[1] - t[1], i = e[2] - t[2];
		return n * n + r * r + i * i;
	}
	return function(r, i, a) {
		a === void 0 && (a = 0);
		let o, s, c = a, l = Co([r, i]);
		do
			o = a, a = null, s = n(l, Co(t[o])), e[o].forEach((e) => {
				let r = n(l, Co(t[e]));
				r < s && (s = r, a = e, c = e);
			});
		while (a !== null);
		return c;
	};
}
function Do(e) {
	if (e.length < 2) return {};
	let t = 0;
	for (; isNaN(e[t][0] + e[t][1]) && t++ < e.length;);
	let n = j(e[t]), r = we().translate([0, 0]).scale(1).rotate(n.invert([180, 0]));
	e = e.map(r);
	let i = [], a = 1;
	for (let t = 0, n = e.length; t < n; t++) {
		let n = e[t][0] ** 2 + e[t][1] ** 2;
		!isFinite(n) || n > 1e32 ? i.push(t) : n > a && (a = n);
	}
	let o = 1e6 * go(a);
	i.forEach((t) => e[t] = [o, 0]), e.push([0, o]), e.push([-o, 0]), e.push([0, -o]);
	let s = Me.from(e);
	s.projection = r;
	let { triangles: c, halfedges: l, inedges: u } = s, d = [];
	for (let n = 0, r = l.length; n < r; n++) if (l[n] < 0) {
		let e = n % 3 == 2 ? n - 2 : n + 1, r = n % 3 == 0 ? n + 2 : n - 1, i = l[e], a = l[r];
		l[i] = a, l[a] = i, l[e] = l[r] = -1, c[n] = c[e] = c[r] = t, u[c[i]] = i % 3 == 0 ? i + 2 : i - 1, u[c[a]] = a % 3 == 0 ? a + 2 : a - 1, d.push(Math.min(n, e, r)), n += 2 - n % 3;
	} else c[n] > e.length - 3 - 1 && (c[n] = t);
	return s;
}
function Oo(e, t) {
	let n = /* @__PURE__ */ new Set();
	return t.length === 2 ? [[0, 1]] : (e.forEach((e) => {
		if (e[0] !== e[1] && !(wo(e.map((e) => t[e])) < 0)) for (let t = 0, r; t < 3; t++) r = (t + 1) % 3, n.add(De([e[t], e[r]]).join("-"));
	}), Array.from(n, (e) => e.split("-").map(Number)));
}
function ko(e) {
	let { triangles: t } = e;
	if (!t) return [];
	let n = [];
	for (let e = 0, r = t.length / 3; e < r; e++) {
		let r = t[3 * e], i = t[3 * e + 1], a = t[3 * e + 2];
		r !== i && i !== a && n.push([
			r,
			a,
			i
		]);
	}
	return n;
}
function Ao(e, t) {
	return e.map((e) => {
		let n = e.map((e) => t[e]).map(Co);
		return So(xo(bo(bo(yo(n[1], n[0]), yo(n[2], n[1])), yo(n[0], n[2]))));
	});
}
function jo(e, t) {
	let n = [];
	return e.forEach((e) => {
		for (let t = 0; t < 3; t++) {
			let r = e[t], i = e[(t + 1) % 3];
			n[r] = n[r] || [], n[r].push(i);
		}
	}), e.length === 0 && (t === 2 ? (n[0] = [1], n[1] = [0]) : t === 1 && (n[0] = [])), n;
}
function Mo(e, t, n) {
	let r = [], i = e.slice();
	if (t.length === 0) {
		if (n.length < 2) return {
			polygons: r,
			centers: i
		};
		if (n.length === 2) {
			let e = Co(n[0]), t = Co(n[1]), a = xo(bo(e, t)), s = yo(a, xo(yo(e, t))), c = [
				a,
				yo(a, s),
				yo(yo(a, s), s),
				yo(yo(yo(a, s), s), s)
			].map(So).map(o);
			return r.push(c), r.push(c.slice().reverse()), {
				polygons: r,
				centers: i
			};
		}
	}
	t.forEach((e, t) => {
		for (let n = 0; n < 3; n++) {
			let i = e[n], a = e[(n + 1) % 3], o = e[(n + 2) % 3];
			r[i] = r[i] || [], r[i].push([
				a,
				o,
				t,
				[
					i,
					a,
					o
				]
			]);
		}
	});
	let a = r.map((e) => {
		let t = [e[0][2]], r = e[0][1];
		for (let n = 1; n < e.length; n++) for (let n = 0; n < e.length; n++) if (e[n][0] == r) {
			r = e[n][1], t.push(e[n][2]);
			break;
		}
		if (t.length > 2) return t;
		if (t.length == 2) {
			let r = No(n[e[0][3][0]], n[e[0][3][1]], i[t[0]]), a = No(n[e[0][3][2]], n[e[0][3][0]], i[t[0]]), s = o(r), c = o(a);
			return [
				t[0],
				c,
				t[1],
				s
			];
		}
	});
	function o(e) {
		let n = -1;
		return i.slice(t.length, 1e400).forEach((r, i) => {
			r[0] === e[0] && r[1] === e[1] && (n = i + t.length);
		}), n < 0 && (n = i.length, i.push(e)), n;
	}
	return {
		polygons: a,
		centers: i
	};
}
function No(e, t, n) {
	e = Co(e), t = Co(t), n = Co(n);
	let r = ho(vo(yo(t, e), n));
	return So(xo(bo(e, t)).map((e) => r * e));
}
function Po(e) {
	let t = [];
	return e.forEach((e) => {
		if (!e) return;
		let n = e[e.length - 1];
		for (let r of e) r > n && t.push([n, r]), n = r;
	}), t;
}
function Fo(e, t) {
	return function(n) {
		let r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
		return e.forEach((e, t) => {
			let a = e.join("-");
			r.set(a, n[t]), i.set(a, !0);
		}), t.forEach((e) => {
			let t = 0, n = -1;
			for (let i = 0; i < 3; i++) {
				let a = De([e[i], e[(i + 1) % 3]]).join("-");
				r.get(a) > t && (t = r.get(a), n = a);
			}
			i.set(n, !1);
		}), e.map((e) => i.get(e.join("-")));
	};
}
function Io(e, t) {
	let n = /* @__PURE__ */ new Set(), r = [];
	e.map((e) => {
		if (!(wo(e.map((e) => t[e > t.length ? 0 : e])) > 1e-12)) for (let t = 0; t < 3; t++) {
			let r = [e[t], e[(t + 1) % 3]], i = `${r[0]}-${r[1]}`;
			n.has(i) ? n.delete(i) : n.add(`${r[1]}-${r[0]}`);
		}
	});
	let i = /* @__PURE__ */ new Map(), a;
	if (n.forEach((e) => {
		e = e.split("-").map(Number), i.set(e[0], e[1]), a = e[0];
	}), a === void 0) return r;
	let o = a;
	do {
		r.push(o);
		let e = i.get(o);
		i.set(o, -1), o = e;
	} while (o > -1 && o !== a);
	return r;
}
// node_modules/d3-geo-voronoi/src/voronoi.js
function Lo(e) {
	let t = function(e) {
		if (t.delaunay = null, t._data = e, typeof t._data == "object" && t._data.type === "FeatureCollection" && (t._data = t._data.features), typeof t._data == "object") {
			let e = t._data.map((e) => [
				t._vx(e),
				t._vy(e),
				e
			]).filter((e) => isFinite(e[0] + e[1]));
			t.points = e.map((e) => [e[0], e[1]]), t.valid = e.map((e) => e[2]), t.delaunay = To(t.points);
		}
		return t;
	};
	return t._vx = function(e) {
		if (typeof e == "object" && "type" in e) return ve(e)[0];
		if (0 in e) return e[0];
	}, t._vy = function(e) {
		if (typeof e == "object" && "type" in e) return ve(e)[1];
		if (1 in e) return e[1];
	}, t.x = function(e) {
		return e ? (t._vx = e, t) : t._vx;
	}, t.y = function(e) {
		return e ? (t._vy = e, t) : t._vy;
	}, t.polygons = function(e) {
		if (e !== void 0 && t(e), !t.delaunay) return !1;
		let n = {
			type: "FeatureCollection",
			features: []
		};
		return t.valid.length === 0 || (t.delaunay.polygons.forEach((e, r) => n.features.push({
			type: "Feature",
			geometry: e ? {
				type: "Polygon",
				coordinates: [[...e, e[0]].map((e) => t.delaunay.centers[e])]
			} : null,
			properties: {
				site: t.valid[r],
				sitecoordinates: t.points[r],
				neighbours: t.delaunay.neighbors[r]
			}
		})), t.valid.length === 1 && n.features.push({
			type: "Feature",
			geometry: { type: "Sphere" },
			properties: {
				site: t.valid[0],
				sitecoordinates: t.points[0],
				neighbours: []
			}
		})), n;
	}, t.triangles = function(e) {
		return e !== void 0 && t(e), t.delaunay ? {
			type: "FeatureCollection",
			features: t.delaunay.triangles.map((e, n) => (e = e.map((e) => t.points[e]), e.center = t.delaunay.centers[n], e)).filter((e) => wo(e) > 0).map((e) => ({
				type: "Feature",
				properties: { circumcenter: e.center },
				geometry: {
					type: "Polygon",
					coordinates: [[...e, e[0]]]
				}
			}))
		} : !1;
	}, t.links = function(e) {
		if (e !== void 0 && t(e), !t.delaunay) return !1;
		let n = t.delaunay.edges.map((e) => be(t.points[e[0]], t.points[e[1]])), r = t.delaunay.urquhart(n);
		return {
			type: "FeatureCollection",
			features: t.delaunay.edges.map((e, i) => ({
				type: "Feature",
				properties: {
					source: t.valid[e[0]],
					target: t.valid[e[1]],
					length: n[i],
					urquhart: !!r[i]
				},
				geometry: {
					type: "LineString",
					coordinates: [t.points[e[0]], t.points[e[1]]]
				}
			}))
		};
	}, t.mesh = function(e) {
		return e !== void 0 && t(e), t.delaunay ? {
			type: "MultiLineString",
			coordinates: t.delaunay.edges.map((e) => [t.points[e[0]], t.points[e[1]]])
		} : !1;
	}, t.cellMesh = function(e) {
		if (e !== void 0 && t(e), !t.delaunay) return !1;
		let { centers: n, polygons: r } = t.delaunay, i = [];
		for (let e of r) if (e) for (let t = e.length, r = e[t - 1], a = e[0], o = 0; o < t; r = a, a = e[++o]) a > r && i.push([n[r], n[a]]);
		return {
			type: "MultiLineString",
			coordinates: i
		};
	}, t._found = void 0, t.find = function(e, n, r) {
		if (t._found = t.delaunay.find(e, n, t._found), !r || be([e, n], t.points[t._found]) < r) return t._found;
	}, t.hull = function(e) {
		e !== void 0 && t(e);
		let n = t.delaunay.hull, r = t.points;
		return n.length === 0 ? null : {
			type: "Polygon",
			coordinates: [[...n.map((e) => r[e]), r[n[0]]]]
		};
	}, e ? t(e) : t;
}
// node_modules/three-conic-polygon-geometry/dist/three-conic-polygon-geometry.mjs
function Ro(e, { resolution: t = 1e400 } = {}) {
	let n = zo(e, t), r = Ae(n), i = Bo(e, t), a = [...r, ...i], o = {
		type: "Polygon",
		coordinates: e
	}, [[s, c], [l, u]] = _e(o), d = s > l || u >= 89 || c <= -89, f = [];
	if (d) {
		let e = Lo(a).triangles(), t = new Map(a.map(([e, t], n) => [`${e}-${t}`, n]));
		e.features.forEach((e) => {
			let n = e.geometry.coordinates[0].slice(0, 3).reverse(), i = [];
			n.forEach(([e, n]) => {
				let r = `${e}-${n}`;
				t.has(r) && i.push(t.get(r));
			}), i.length === 3 && (!i.some((e) => e < r.length) || Ho(e.properties.circumcenter, o, d)) && f.push(...i);
		});
	} else if (i.length) {
		let e = Ua.from(a);
		for (let t = 0, n = e.triangles.length; t < n; t += 3) {
			let n = [
				2,
				1,
				0
			].map((n) => e.triangles[t + n]), i = n.map((e) => a[e]);
			(!n.some((e) => e < r.length) || Ho([0, 1].map((e) => ke(i, (t) => t[e])), o, d)) && f.push(...n);
		}
	} else {
		let { vertices: e, holes: t = [] } = ii(n);
		f = fr(e, t, 2);
	}
	let p = he(De(a, (e) => e[0]), [0, 1]), m = he(De(a, (e) => e[1]), [0, 1]), h = a.map(([e, t]) => [p(e), m(t)]);
	return {
		contour: n,
		triangles: {
			points: a,
			indices: f,
			uvs: h
		}
	};
}
function zo(e, t) {
	return e.map((e) => {
		let n = [], r;
		return e.forEach((e) => {
			if (r) {
				let i = be(e, r) * 180 / Math.PI;
				if (i > t) {
					let a = Se(r, e), o = 1 / Math.ceil(i / t), s = o;
					for (; s < 1;) n.push(a(s)), s += o;
				}
			}
			n.push(r = e);
		}), n;
	});
}
function Bo(e, t) {
	let n = {
		type: "Polygon",
		coordinates: e
	}, [[r, i], [a, o]] = _e(n);
	if (Math.min(Math.abs(a - r), Math.abs(o - i)) < t) return [];
	let s = r > a || o >= 89 || i <= -89;
	return Vo(t, {
		minLng: r,
		maxLng: a,
		minLat: i,
		maxLat: o
	}).filter((e) => Ho(e, n, s));
}
function Vo(e, { minLng: t, maxLng: n, minLat: r, maxLat: i } = {}) {
	let a = Math.round((360 / e) ** 2 / Math.PI), o = (1 + Math.sqrt(5)) / 2, s = (e) => e / o * 360 % 360 - 180, c = (e) => Math.acos(2 * e / a - 1) / Math.PI * 180 - 90, l = (e) => a * (Math.cos((e + 90) * Math.PI / 180) + 1) / 2, u = [i === void 0 ? 0 : Math.ceil(l(i)), r === void 0 ? a - 1 : Math.floor(l(r))], d = t === void 0 && n === void 0 ? () => !0 : t === void 0 ? (e) => e <= n : n === void 0 ? (e) => e >= t : n >= t ? (e) => e >= t && e <= n : (e) => e >= t || e <= n, f = [];
	for (let e = u[0]; e <= u[1]; e++) {
		let t = s(e);
		d(t) && f.push([t, c(e)]);
	}
	return f;
}
function Ho(e, t, n = !1) {
	return n ? ye(t, e) : io(e, t);
}
var Uo = window.THREE ? window.THREE : {
	BufferGeometry: a,
	Float32BufferAttribute: h
}, Wo = new Uo.BufferGeometry().setAttribute ? "setAttribute" : "addAttribute", Go = class e extends Uo.BufferGeometry {
	constructor(e, t, n, r, i, a, o) {
		super(), this.type = "ConicPolygonGeometry", this.parameters = {
			polygonGeoJson: e,
			bottomHeight: t,
			topHeight: n,
			closedBottom: r,
			closedTop: i,
			includeSides: a,
			curvatureResolution: o
		}, t ||= 0, n ||= 1, r = r === void 0 || r, i = i === void 0 || i, a = a === void 0 || a, o ||= 5;
		let { contour: s, triangles: c } = Ro(e, { resolution: o }), l = Ae(c.uvs), u = [], d = [], f = [], p = 0, m = (e) => {
			let t = Math.round(u.length / 3), n = f.length;
			u = u.concat(e.vertices), d = d.concat(e.uvs), f = f.concat(t ? e.indices.map((e) => e + t) : e.indices), this.addGroup(n, f.length - n, p++);
		};
		a && m(g()), r && m(_(t, !1)), i && m(_(n, !0)), this.setIndex(f), this[Wo]("position", new Uo.Float32BufferAttribute(u, 3)), this[Wo]("uv", new Uo.Float32BufferAttribute(d, 2)), this.computeVertexNormals();
		function h(e, t) {
			let n = typeof t == "function" ? t : () => t;
			return ii(e.map((e) => e.map(([e, t]) => Ko(t, e, n(e, t)))));
		}
		function g() {
			let { vertices: e, holes: r } = h(s, t), { vertices: i } = h(s, n), a = Ae([i, e]), o = Math.round(i.length / 3), c = new Set(r), l = 0, u = [];
			for (let e = 0; e < o; e++) {
				let t = e + 1;
				if (t === o) t = l;
				else if (c.has(t)) {
					let e = t;
					t = l, l = e;
				}
				u.push(e, e + o, t + o), u.push(t + o, t, e);
			}
			let d = [];
			for (let e = 1; e >= 0; e--) for (let t = 0; t < o; t += 1) d.push(t / (o - 1), e);
			return {
				indices: u,
				vertices: a,
				uvs: d
			};
		}
		function _(e, t = !0) {
			return {
				indices: t ? c.indices : c.indices.slice().reverse(),
				vertices: h([c.points], e).vertices,
				uvs: l
			};
		}
	}
	clone() {
		return new e(this.parameters.polygonGeoJson, this.parameters.bottomHeight, this.parameters.topHeight, this.parameters.closedBottom, this.parameters.closedTop, this.parameters.includeSides, this.parameters.curvatureResolution).copy(this);
	}
};
function Ko(e, t, n = 0) {
	let r = (90 - e) * Math.PI / 180, i = (90 - t) * Math.PI / 180;
	return [
		n * Math.sin(r) * Math.cos(i),
		n * Math.cos(r),
		n * Math.sin(r) * Math.sin(i)
	];
}
// node_modules/index-array-by/dist/index-array-by.mjs
function qo(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Jo(e) {
	if (Array.isArray(e)) return e;
}
function Yo(e) {
	if (Array.isArray(e)) return qo(e);
}
function Xo(e) {
	if (typeof Symbol < "u" && e[Symbol.iterator] != null || e["@@iterator"] != null) return Array.from(e);
}
function Zo(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t !== 0) for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Qo() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function $o() {
	throw TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function es(e, t) {
	if (e == null) return {};
	var n, r, i = ts(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.includes(n) || {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function ts(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.includes(r)) continue;
		n[r] = e[r];
	}
	return n;
}
function ns(e, t) {
	return Jo(e) || Zo(e, t) || os(e, t) || Qo();
}
function rs(e) {
	return Yo(e) || Xo(e) || os(e) || $o();
}
function is(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t);
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return String(e);
}
function as(e) {
	var t = is(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function os(e, t) {
	if (e) {
		if (typeof e == "string") return qo(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? qo(e, t) : void 0;
	}
}
var ss = (function() {
	var e = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : [], t = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : [], n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : !0, r = arguments.length > 3 && arguments[3] !== void 0 && arguments[3], i = (t instanceof Array ? t.length ? t : [void 0] : [t]).map(function(e) {
		return {
			keyAccessor: e,
			isProp: !(e instanceof Function)
		};
	}), a = e.reduce(function(e, t) {
		var r = e, a = t;
		return i.forEach(function(e, t) {
			var o = e.keyAccessor, s = e.isProp, c;
			if (s) {
				var l = a, u = l[o], d = es(l, [o].map(as));
				c = u, a = d;
			} else c = o(a, t);
			t + 1 < i.length ? (r.hasOwnProperty(c) || (r[c] = {}), r = r[c]) : n ? (r.hasOwnProperty(c) || (r[c] = []), r[c].push(a)) : r[c] = a;
		}), e;
	}, {});
	n instanceof Function && (function e(t) {
		var r = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 1;
		r === i.length ? Object.keys(t).forEach(function(e) {
			return t[e] = n(t[e]);
		}) : Object.values(t).forEach(function(t) {
			return e(t, r + 1);
		});
	})(a);
	var o = a;
	return r && (o = [], (function e(t) {
		var n = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : [];
		n.length === i.length ? o.push({
			keys: n,
			vals: t
		}) : Object.entries(t).forEach(function(t) {
			var r = ns(t, 2), i = r[0];
			return e(r[1], [].concat(rs(n), [i]));
		});
	})(a), t instanceof Array && t.length === 0 && o.length === 1 && (o[0].keys = [])), o;
}), cs = () => {
	throw Error("the h3 hexagon library is not part of the trimmed globe module (scripts/vendor/globe_gl.mjs)");
}, ls = cs, us = cs, ds = cs, fs = cs, ps = () => {
	throw Error("three.js's WebGPU renderer is not part of the trimmed globe module (scripts/vendor/globe_gl.mjs)");
}, ms = class {
	constructor() {
		ps();
	}
}, hs = class {
	constructor() {
		ps();
	}
}, gs = /* @__PURE__ */ tt({
	Fn: () => vs,
	If: () => ys,
	Loop: () => ws,
	asin: () => Os,
	cos: () => Ds,
	exp: () => ks,
	float: () => Ss,
	instanceIndex: () => Cs,
	negate: () => As,
	sin: () => Es,
	sqrt: () => Ts,
	storage: () => xs,
	uniform: () => bs
}), _s = () => {
	throw Error("three.js's shading language (TSL) is not part of the trimmed globe module (scripts/vendor/globe_gl.mjs)");
}, vs = _s, ys = _s, bs = _s, xs = _s, Ss = _s, Cs = _s, ws = _s, Ts = _s, Es = _s, Ds = _s, Os = _s, ks = _s, As = _s, js = (e) => {
	e instanceof Array ? e.forEach(js) : (e.map && e.map.dispose(), e.dispose());
}, Ms = (e) => {
	e.geometry && e.geometry.dispose(), e.material && js(e.material), e.texture && e.texture.dispose(), e.children && e.children.forEach(Ms);
}, W = (e) => {
	if (e && e.children) for (; e.children.length;) {
		let t = e.children[0];
		e.remove(t), Ms(t);
	}
};
function Ns(e, t) {
	let n = new t();
	return n._destructor?.(), {
		linkProp: function(t) {
			return {
				default: n[t](),
				onChange(n, r) {
					r[e][t](n);
				},
				triggerUpdate: !1
			};
		},
		linkMethod: function(t) {
			return function(n, ...r) {
				let i = n[e], a = i[t](...r);
				return a === i ? this : a;
			};
		}
	};
}
var G = 100;
function Ps() {
	return G;
}
function Fs(e, t, n = 0) {
	let r = (90 - e) * Math.PI / 180, i = (90 - t) * Math.PI / 180, a = G * (1 + n), o = Math.sin(r);
	return {
		x: a * o * Math.cos(i),
		y: a * Math.cos(r),
		z: a * o * Math.sin(i)
	};
}
function Is({ x: e, y: t, z: n }) {
	let r = Math.sqrt(e * e + t * t + n * n), i = Math.acos(t / r), a = Math.atan2(n, e);
	return {
		lat: 90 - i * 180 / Math.PI,
		lng: 90 - a * 180 / Math.PI - (a < -Math.PI / 2 ? 360 : 0),
		altitude: r / G - 1
	};
}
function Ls(e) {
	return e * Math.PI / 180;
}
var Rs = window.THREE ? window.THREE : {
	BackSide: t,
	BufferAttribute: i,
	Color: c,
	Mesh: S,
	ShaderMaterial: oe
}, zs = "\nuniform float hollowRadius;\n\nvarying vec3 vVertexWorldPosition;\nvarying vec3 vVertexNormal;\nvarying float vCameraDistanceToObjCenter;\nvarying float vVertexAngularDistanceToHollowRadius;\n\nvoid main() {    \n  vVertexNormal	= normalize(normalMatrix * normal);\n  vVertexWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;\n  \n  vec4 objCenterViewPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);\n  vCameraDistanceToObjCenter = length(objCenterViewPosition);\n  \n  float edgeAngle = atan(hollowRadius / vCameraDistanceToObjCenter);\n  float vertexAngle = acos(dot(normalize(modelViewMatrix * vec4(position, 1.0)), normalize(objCenterViewPosition)));\n  vVertexAngularDistanceToHollowRadius = vertexAngle - edgeAngle;\n\n  gl_Position	= projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}", Bs = "\nuniform vec3 color;\nuniform float coefficient;\nuniform float power;\nuniform float hollowRadius;\n\nvarying vec3 vVertexNormal;\nvarying vec3 vVertexWorldPosition;\nvarying float vCameraDistanceToObjCenter;\nvarying float vVertexAngularDistanceToHollowRadius;\n\nvoid main() {\n  if (vCameraDistanceToObjCenter < hollowRadius) discard; // inside the hollowRadius\n  if (vVertexAngularDistanceToHollowRadius < 0.0) discard; // frag position is within the hollow radius\n\n  vec3 worldCameraToVertex = vVertexWorldPosition - cameraPosition;\n  vec3 viewCameraToVertex	= (viewMatrix * vec4(worldCameraToVertex, 0.0)).xyz;\n  viewCameraToVertex = normalize(viewCameraToVertex);\n  float intensity	= pow(\n    coefficient + dot(vVertexNormal, viewCameraToVertex),\n    power\n  );\n  gl_FragColor = vec4(color, intensity);\n}";
function Vs(e, t, n, r) {
	return new Rs.ShaderMaterial({
		depthWrite: !1,
		transparent: !0,
		vertexShader: zs,
		fragmentShader: Bs,
		uniforms: {
			coefficient: { value: e },
			color: { value: new Rs.Color(t) },
			power: { value: n },
			hollowRadius: { value: r }
		}
	});
}
function Hs(e, t) {
	let n = e.clone(), r = new Float32Array(e.attributes.position.count * 3);
	for (let n = 0, i = r.length; n < i; n++) {
		let i = e.attributes.normal.array[n], a = e.attributes.position.array[n];
		r[n] = a + i * t;
	}
	return n.setAttribute("position", new Rs.BufferAttribute(r, 3)), n;
}
var Us = class extends Rs.Mesh {
	constructor(e, { color: t = "gold", size: n = 2, coefficient: r = .5, power: i = 1, hollowRadius: a = 0, backside: o = !0 } = {}) {
		super();
		let s = Hs(e, n), c = Vs(r, t, i, a);
		o && (c.side = Rs.BackSide), this.geometry = s, this.material = c;
	}
}, Ws = window.THREE ? window.THREE : {
	Color: c,
	Group: _,
	LineBasicMaterial: y,
	LineSegments: b,
	Mesh: S,
	MeshPhongMaterial: T,
	SphereGeometry: se,
	SRGBColorSpace: re,
	TextureLoader: ce
}, Gs = P({
	props: {
		globeImageUrl: {},
		bumpImageUrl: {},
		showGlobe: {
			default: !0,
			onChange(e, t) {
				t.globeGroup.visible = !!e;
			},
			triggerUpdate: !1
		},
		showGraticules: {
			default: !1,
			onChange(e, t) {
				t.graticulesObj.visible = !!e;
			},
			triggerUpdate: !1
		},
		showAtmosphere: {
			default: !0,
			onChange(e, t) {
				t.atmosphereObj && (t.atmosphereObj.visible = !!e);
			},
			triggerUpdate: !1
		},
		atmosphereColor: { default: "lightskyblue" },
		atmosphereAltitude: { default: .15 },
		globeCurvatureResolution: { default: 4 },
		globeTileEngineUrl: { onChange(e, t) {
			t.tileEngine.tileUrl = e;
		} },
		globeTileEngineMaxLevel: {
			default: 17,
			onChange(e, t) {
				t.tileEngine.maxLevel = e;
			},
			triggerUpdate: !1
		},
		updatePov: {
			onChange(e, t) {
				t.tileEngine.updatePov(e);
			},
			triggerUpdate: !1
		},
		onReady: {
			default: () => {},
			triggerUpdate: !1
		}
	},
	methods: {
		globeMaterial: function(e, t) {
			return t === void 0 ? e.globeObj.material : (e.globeObj.material = t || e.defaultGlobeMaterial, this);
		},
		globeTileEngineClearCache: function(e) {
			e.tileEngine.clearTiles();
		},
		_destructor: function(e) {
			Ms(e.globeObj), Ms(e.tileEngine), Ms(e.graticulesObj);
		}
	},
	stateInit: () => {
		let e = new Ws.MeshPhongMaterial({ color: 0 }), t = new Ws.Mesh(void 0, e);
		t.rotation.y = -Math.PI / 2;
		let n = new sr(G), r = new Ws.Group();
		return r.__globeObjType = "globe", r.add(t), r.add(n), {
			globeGroup: r,
			globeObj: t,
			graticulesObj: new Ws.LineSegments(new ci(xe(), G, 2), new Ws.LineBasicMaterial({
				color: "lightgrey",
				transparent: !0,
				opacity: .1
			})),
			defaultGlobeMaterial: e,
			tileEngine: n
		};
	},
	init(e, t) {
		W(e), t.scene = e, t.scene.add(t.globeGroup), t.scene.add(t.graticulesObj), t.ready = !1;
	},
	update(e, t) {
		let n = e.globeObj.material;
		if (e.tileEngine.visible = !(e.globeObj.visible = !e.globeTileEngineUrl), t.hasOwnProperty("globeCurvatureResolution")) {
			e.globeObj.geometry?.dispose();
			let t = Math.max(4, Math.round(360 / e.globeCurvatureResolution));
			e.globeObj.geometry = new Ws.SphereGeometry(G, t, t / 2), e.tileEngine.curvatureResolution = e.globeCurvatureResolution;
		}
		if (t.hasOwnProperty("globeImageUrl") && (e.globeImageUrl ? new Ws.TextureLoader().load(e.globeImageUrl, (t) => {
			t.colorSpace = Ws.SRGBColorSpace, n.map?.dispose(), n.map = t, n.color = null, n.needsUpdate = !0, !e.ready && (e.ready = !0) && setTimeout(e.onReady);
		}) : !n.color && (n.color = new Ws.Color(0))), t.hasOwnProperty("bumpImageUrl") && (e.bumpImageUrl ? e.bumpImageUrl && new Ws.TextureLoader().load(e.bumpImageUrl, (e) => {
			n.bumpMap?.dispose(), n.bumpMap = e, n.needsUpdate = !0;
		}) : (n.bumpMap = null, n.needsUpdate = !0)), (t.hasOwnProperty("atmosphereColor") || t.hasOwnProperty("atmosphereAltitude")) && (e.atmosphereObj && (e.scene.remove(e.atmosphereObj), Ms(e.atmosphereObj)), e.atmosphereColor && e.atmosphereAltitude)) {
			let t = e.atmosphereObj = new Us(e.globeObj.geometry, {
				color: e.atmosphereColor,
				size: G * e.atmosphereAltitude,
				hollowRadius: G,
				coefficient: .1,
				power: 3.5
			});
			t.visible = !!e.showAtmosphere, t.__globeObjType = "atmosphere", e.scene.add(t);
		}
		e.ready || e.globeImageUrl && !e.globeTileEngineUrl || (e.ready = !0, e.onReady());
	}
}), Ks = (e) => isNaN(e) ? parseInt(V(e).toHex(), 16) : e, qs = (e) => e && isNaN(e) ? Ee(e).opacity : 1, Js = (e, t = !0, n = !1) => {
	let r, i = 1, a = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.eE+-]+)\s*\)$/.exec(e.trim().toLowerCase());
	if (a) {
		let [e, t, n, o] = a.slice(1);
		r = new c(`rgb(${+e},${+t},${+n})`), i = Math.min(+o, 1);
	} else r = new c(e);
	n && r.convertLinearToSRGB();
	let o = r.toArray();
	return t ? [...o, i] : o;
};
function Ys(e, t, n) {
	return e.opacity = t, e.transparent = t < 1, e.depthWrite = t >= 1, e;
}
var Xs = window.THREE ? window.THREE : { BufferAttribute: i };
function Zs(e, t = 1, n = Float32Array) {
	if (t === 1) return new Xs.BufferAttribute(new n(e), t);
	let r = new Xs.BufferAttribute(new n(e.length * t), t);
	for (let n = 0, i = e.length; n < i; n++) r.set(e[n], n * t);
	return r;
}
function Qs(e) {
	let t = e.itemSize, n = [];
	for (let r = 0; r < e.count; r++) n.push(e.array.slice(r * t, (r + 1) * t));
	return n;
}
var $s = class extends wa {
	constructor(e, { dataBindAttr: t = "__data", objBindAttr: n = "__threeObj", removeDelay: r = 0 } = {}) {
		super(), this.scene = e, this.#e = t, this.#t = n, this.#n = r, this.onRemoveObj(() => {});
	}
	onCreateObj(e) {
		return super.onCreateObj((t) => {
			let n = e(t);
			return t[this.#t] = n, n[this.#e] = t, this.scene.add(n), n;
		}), this;
	}
	onRemoveObj(e) {
		return super.onRemoveObj((t, n) => {
			let r = super.getData(t);
			e(t, n);
			let i = () => {
				this.scene.remove(t), Ms(t), delete r[this.#t];
			};
			this.#n ? setTimeout(i, this.#n) : i();
		}), this;
	}
	scene;
	#e;
	#t;
	#n;
}, ec = window.THREE ? window.THREE : {
	BufferGeometry: a,
	CylinderGeometry: d,
	Matrix4: x,
	Mesh: S,
	MeshLambertMaterial: w,
	Object3D: D,
	Vector3: fe
}, tc = Object.assign({}, Ie), nc = tc.BufferGeometryUtils || tc, rc = P({
	props: {
		pointsData: { default: [] },
		pointLat: { default: "lat" },
		pointLng: { default: "lng" },
		pointColor: { default: () => "#ffffaa" },
		pointAltitude: { default: .1 },
		pointRadius: { default: .25 },
		pointResolution: {
			default: 12,
			triggerUpdate: !1
		},
		pointsMerge: { default: !1 },
		pointsTransitionDuration: {
			default: 1e3,
			triggerUpdate: !1
		}
	},
	init(e, t, { tweenGroup: n }) {
		W(e), t.scene = e, t.tweenGroup = n, t.dataMapper = new $s(e, { objBindAttr: "__threeObjPoint" });
	},
	update(e, t) {
		let n = B(e.pointLat), r = B(e.pointLng), i = B(e.pointAltitude), a = B(e.pointRadius), o = B(e.pointColor), s = new ec.CylinderGeometry(1, 1, 1, e.pointResolution);
		s.applyMatrix4(new ec.Matrix4().makeRotationX(Math.PI / 2)), s.applyMatrix4(new ec.Matrix4().makeTranslation(0, 0, -.5));
		let c = 2 * Math.PI * G / 360, l = {};
		if (!e.pointsMerge && t.hasOwnProperty("pointsMerge") && W(e.scene), e.dataMapper.scene = e.pointsMerge ? new ec.Object3D() : e.scene, e.dataMapper.onCreateObj(u).onUpdateObj(d).digest(e.pointsData), e.pointsMerge) {
			let t = e.pointsData.length ? (nc.mergeGeometries || nc.mergeBufferGeometries)(e.pointsData.map((t) => {
				let n = e.dataMapper.getObj(t), r = n.geometry.clone();
				n.updateMatrix(), r.applyMatrix4(n.matrix);
				let i = Js(o(t));
				return r.setAttribute("color", Zs(Array(r.getAttribute("position").count).fill(i), 4)), r;
			})) : new ec.BufferGeometry(), n = new ec.Mesh(t, new ec.MeshLambertMaterial({
				color: 0xffffff,
				transparent: !0,
				vertexColors: !0
			}));
			n.__globeObjType = "points", n.__data = e.pointsData, e.dataMapper.clear(), W(e.scene), e.scene.add(n);
		}
		function u() {
			let e = new ec.Mesh(s);
			return e.__globeObjType = "point", e;
		}
		function d(t, s) {
			let u = (n) => {
				let { r, alt: i, lat: a, lng: o } = t.__currentTargetD = n;
				Object.assign(t.position, Fs(a, o));
				let s = e.pointsMerge ? new ec.Vector3(0, 0, 0) : e.scene.localToWorld(new ec.Vector3(0, 0, 0));
				t.lookAt(s), t.scale.x = t.scale.y = Math.min(30, r) * c, t.scale.z = Math.max(i * G, .1);
			}, d = {
				alt: +i(s),
				r: +a(s),
				lat: +n(s),
				lng: +r(s)
			}, f = t.__currentTargetD || Object.assign({}, d, { alt: -.001 });
			if (Object.keys(d).some((e) => f[e] !== d[e]) && (e.pointsMerge || !e.pointsTransitionDuration || e.pointsTransitionDuration < 0 ? u(d) : e.tweenGroup.add(new Zt(f).to(d, e.pointsTransitionDuration).easing(F.Quadratic.InOut).onUpdate(u).onComplete(function() {
				e.tweenGroup.remove(this);
			}).start())), !e.pointsMerge) {
				let e = o(s), n = e ? qs(e) : 0, r = !!n;
				t.visible = r, r && (l.hasOwnProperty(e) || (l[e] = new ec.MeshLambertMaterial({
					color: Ks(e),
					transparent: n < 1,
					opacity: n
				})), t.material = l[e]);
			}
		}
	}
}), ic = () => ({
	uniforms: {
		dashOffset: { value: 0 },
		dashSize: { value: 1 },
		gapSize: { value: 0 },
		dashTranslate: { value: 0 }
	},
	vertexShader: `
    ${ae.common}
    ${ae.logdepthbuf_pars_vertex}
  
    uniform float dashTranslate; 

    attribute vec4 color;
    varying vec4 vColor;
    
    attribute float relDistance;
    varying float vRelDistance;

    void main() {
      // pass through colors and distances
      vColor = color;
      vRelDistance = relDistance + dashTranslate;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  
      ${ae.logdepthbuf_vertex}
    }
  `,
	fragmentShader: `
    ${ae.logdepthbuf_pars_fragment}

    uniform float dashOffset; 
    uniform float dashSize;
    uniform float gapSize; 
    
    varying vec4 vColor;
    varying float vRelDistance;
    
    void main() {
      // ignore pixels in the gap
      if (vRelDistance < dashOffset) discard;
      if (mod(vRelDistance - dashOffset, dashSize + gapSize) > dashSize) discard;
    
      // set px color: [r, g, b, a], interpolated between vertices 
      gl_FragColor = vColor; 
  
      ${ae.logdepthbuf_fragment}
    }
  `
}), ac = (e) => (e.uniforms.uSurfaceRadius = {
	type: "float",
	value: 0
}, e.vertexShader = ("attribute float surfaceRadius;\nvarying float vSurfaceRadius;\nvarying vec3 vPos;\n" + e.vertexShader).replace("void main() {", "void main() {\nvSurfaceRadius = surfaceRadius;\nvPos = position;"), e.fragmentShader = ("uniform float uSurfaceRadius;\nvarying float vSurfaceRadius;\nvarying vec3 vPos;\n" + e.fragmentShader).replace("void main() {", "void main() {\nif (length(vPos) < max(uSurfaceRadius, vSurfaceRadius)) discard;"), e), oc = (e) => (e.vertexShader = `
    attribute float r;
    
    const float PI = 3.1415926535897932384626433832795;
    float toRad(in float a) {
      return a * PI / 180.0;
    }
    
    vec3 Polar2Cartesian(in vec3 c) { // [lat, lng, r]
      float phi = toRad(90.0 - c.x);
      float theta = toRad(90.0 - c.y);
      float r = c.z;
      return vec3( // x,y,z
        r * sin(phi) * cos(theta),
        r * cos(phi),
        r * sin(phi) * sin(theta)
      );
    }
    
    vec2 Cartesian2Polar(in vec3 p) {
      float r = sqrt(p.x * p.x + p.y * p.y + p.z * p.z);
      float phi = acos(p.y / r);
      float theta = atan(p.z, p.x);
      return vec2( // lat,lng
        90.0 - phi * 180.0 / PI,
        90.0 - theta * 180.0 / PI - (theta < -PI / 2.0 ? 360.0 : 0.0)
      );
    }
    ${e.vertexShader.replace("}", "                  \n        vec3 pos = Polar2Cartesian(vec3(Cartesian2Polar(position), r));\n        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);\n      }\n    ")}
  `, e), sc = (e, t) => (e.onBeforeCompile = (n) => {
	e.userData.shader = t(n);
}, e), cc = (e, t = (e) => e) => {
	if (e.userData.shader) t(e.userData.shader.uniforms);
	else {
		let n = e.onBeforeCompile;
		e.onBeforeCompile = (e) => {
			n(e), t(e.uniforms);
		};
	}
}, lc = window.THREE ? window.THREE : {
	BufferGeometry: a,
	CubicBezierCurve3: l,
	Curve: u,
	Group: _,
	Line: v,
	Mesh: S,
	NormalBlending: E,
	ShaderMaterial: oe,
	TubeGeometry: ue,
	Vector3: fe
}, uc = Ta.default.default || Ta.default, dc = P({
	props: {
		arcsData: { default: [] },
		arcStartLat: { default: "startLat" },
		arcStartLng: { default: "startLng" },
		arcStartAltitude: { default: 0 },
		arcEndLat: { default: "endLat" },
		arcEndLng: { default: "endLng" },
		arcEndAltitude: { default: 0 },
		arcColor: { default: () => "#ffffaa" },
		arcAltitude: {},
		arcAltitudeAutoScale: { default: .5 },
		arcStroke: {},
		arcCurveResolution: {
			default: 64,
			triggerUpdate: !1
		},
		arcCircularResolution: {
			default: 6,
			triggerUpdate: !1
		},
		arcDashLength: { default: 1 },
		arcDashGap: { default: 0 },
		arcDashInitialGap: { default: 0 },
		arcDashAnimateTime: { default: 0 },
		arcsTransitionDuration: {
			default: 1e3,
			triggerUpdate: !1
		}
	},
	methods: {
		pauseAnimation: function(e) {
			e.ticker?.pause();
		},
		resumeAnimation: function(e) {
			e.ticker?.resume();
		},
		_destructor: function(e) {
			e.sharedMaterial.dispose(), e.ticker?.dispose();
		}
	},
	stateInit: ({ tweenGroup: e }) => ({
		tweenGroup: e,
		ticker: new uc(),
		sharedMaterial: new lc.ShaderMaterial({
			...ic(),
			transparent: !0,
			blending: lc.NormalBlending
		})
	}),
	init(e, t) {
		W(e), t.scene = e, t.dataMapper = new $s(e, { objBindAttr: "__threeObjArc" }).onCreateObj(() => {
			let e = new lc.Group();
			return e.__globeObjType = "arc", e;
		}), t.ticker.onTick.add((e, n) => {
			t.dataMapper.entries().map(([, e]) => e).filter((e) => e.children.length && e.children[0].material && e.children[0].__dashAnimateStep).forEach((e) => {
				let t = e.children[0], r = t.__dashAnimateStep * n, i = t.material.uniforms.dashTranslate.value % 1e9;
				t.material.uniforms.dashTranslate.value = i + r;
			});
		});
	},
	update(e, t) {
		let n = B(e.arcStartLat), r = B(e.arcStartLng), i = B(e.arcStartAltitude), a = B(e.arcEndLat), o = B(e.arcEndLng), s = B(e.arcEndAltitude), c = B(e.arcAltitude), l = B(e.arcAltitudeAutoScale), u = B(e.arcStroke), d = B(e.arcColor), f = B(e.arcDashLength), p = B(e.arcDashGap), m = B(e.arcDashInitialGap), h = B(e.arcDashAnimateTime), g = ["arcCurveResolution", "arcCircularResolution"].some((e) => t.hasOwnProperty(e));
		e.dataMapper.onUpdateObj((b, x) => {
			let S = u(x), C = S != null;
			if (!b.children.length || C !== (b.children[0].type === "Mesh")) {
				W(b);
				let t = C ? new lc.Mesh() : new lc.Line(new lc.BufferGeometry());
				t.material = e.sharedMaterial.clone(), b.add(t);
			}
			let w = b.children[0];
			Object.assign(w.material.uniforms, {
				dashSize: { value: f(x) },
				gapSize: { value: p(x) },
				dashOffset: { value: m(x) }
			});
			let T = h(x);
			w.__dashAnimateStep = T > 0 ? 1e3 / T : 0;
			let E = d(x), D = C ? e.arcCircularResolution + 1 : 1, O = JSON.stringify(E instanceof Function ? [...Array(e.arcCurveResolution + 1)].map((t, n) => E(n / e.arcCurveResolution)) : E);
			(g || O !== w.__vertexAttrsKey) && (w.__vertexAttrsKey = O, w.geometry.getAttribute("color") && w.geometry.dispose(), w.geometry.setAttribute("color", v(E, e.arcCurveResolution, D)), w.geometry.setAttribute("relDistance", y(e.arcCurveResolution, D, !0)));
			let k = w.geometry.getAttribute("color"), ee = w.geometry.getAttribute("relDistance");
			!C && t.hasOwnProperty("arcCurveResolution") && (w.geometry.dispose(), w.geometry.deleteAttribute("position"));
			let te = (t) => {
				let { stroke: n, ...r } = b.__currentTargetD = t, i = _(r);
				C ? (w.geometry && w.geometry.dispose(), w.geometry = new lc.TubeGeometry(i, e.arcCurveResolution, n / 2, e.arcCircularResolution), w.geometry.setAttribute("color", k), w.geometry.setAttribute("relDistance", ee)) : w.geometry.setFromPoints(i.getPoints(e.arcCurveResolution));
			}, ne = {
				stroke: S,
				alt: c(x),
				altAutoScale: +l(x),
				startLat: +n(x),
				startLng: +r(x),
				startAlt: +i(x),
				endLat: +a(x),
				endLng: +o(x),
				endAlt: +s(x)
			}, re = b.__currentTargetD || Object.assign({}, ne, { altAutoScale: -.001 });
			(Object.keys(ne).some((e) => re[e] !== ne[e]) || g) && (!e.arcsTransitionDuration || e.arcsTransitionDuration < 0 ? te(ne) : e.tweenGroup.add(new Zt(re).to(ne, e.arcsTransitionDuration).easing(F.Quadratic.InOut).onUpdate(te).onComplete(function() {
				e.tweenGroup.remove(this);
			}).start()));
		}).digest(e.arcsData);
		function _({ alt: e, altAutoScale: t, startLat: n, startLng: r, startAlt: i, endLat: a, endLng: o, endAlt: s }) {
			let c = ([e, t, n]) => {
				let { x: r, y: i, z: a } = Fs(t, e, n);
				return new lc.Vector3(r, i, a);
			}, l = [r, n], u = [o, a], d = e;
			if (d ??= be(l, u) / 2 * t + Math.max(i, s), d || i || s) {
				let e = Se(l, u), t = (e, t) => t + (t - e) * (e < t ? .5 : .25), [n, r] = [.25, .75].map((n) => [...e(n), t(n < .5 ? i : s, d)]);
				return new lc.CubicBezierCurve3(...[
					[...l, i],
					n,
					r,
					[...u, s]
				].map(c));
			}
			{
				let e = .001;
				return f(...[[...l, e], [...u, e]].map(c));
			}
			function f(e, t) {
				let n = e.angleTo(t), r = n === 0 ? () => e.clone() : (r) => new lc.Vector3().addVectors(e.clone().multiplyScalar(Math.sin((1 - r) * n)), t.clone().multiplyScalar(Math.sin(r * n))).divideScalar(Math.sin(n)), i = new lc.Curve();
				return i.getPoint = r, i;
			}
		}
		function v(e, t, n = 1) {
			let r = t + 1, i;
			if (e instanceof Array || e instanceof Function) {
				let t = e instanceof Array ? he().domain(e.map((t, n) => n / (e.length - 1))).range(e) : e;
				i = (e) => Js(t(e), !0, !0);
			} else {
				let t = Js(e, !0, !0);
				i = () => t;
			}
			let a = [];
			for (let e = 0, t = r; e < t; e++) {
				let r = i(e / (t - 1));
				for (let e = 0; e < n; e++) a.push(r);
			}
			return Zs(a, 4);
		}
		function y(e, t = 1, n = !1) {
			let r = e + 1, i = [];
			for (let e = 0, n = r; e < n; e++) {
				let r = e / (n - 1);
				for (let e = 0; e < t; e++) i.push(r);
			}
			return n && i.reverse(), Zs(i, 1);
		}
	}
}), fc = window.THREE ? window.THREE : {
	BufferGeometry: a,
	DoubleSide: p,
	Mesh: S,
	MeshLambertMaterial: w,
	Object3D: D
}, pc = Object.assign({}, Ie), mc = pc.BufferGeometryUtils || pc, hc = P({
	props: {
		hexBinPointsData: { default: [] },
		hexBinPointLat: { default: "lat" },
		hexBinPointLng: { default: "lng" },
		hexBinPointWeight: { default: 1 },
		hexBinResolution: { default: 4 },
		hexMargin: { default: .2 },
		hexTopCurvatureResolution: { default: 5 },
		hexTopColor: { default: () => "#ffffaa" },
		hexSideColor: { default: () => "#ffffaa" },
		hexAltitude: { default: ({ sumWeight: e }) => e * .01 },
		hexBinMerge: { default: !1 },
		hexTransitionDuration: {
			default: 1e3,
			triggerUpdate: !1
		}
	},
	init(e, t, { tweenGroup: n }) {
		W(e), t.scene = e, t.tweenGroup = n, t.dataMapper = new $s(e, { objBindAttr: "__threeObjHexbin" });
	},
	update(e, t) {
		let n = B(e.hexBinPointLat), r = B(e.hexBinPointLng), i = B(e.hexBinPointWeight), a = B(e.hexAltitude), o = B(e.hexTopColor), s = B(e.hexSideColor), c = B(e.hexMargin), l = ss(e.hexBinPointsData.map((t) => ({
			...t,
			h3Idx: ls(n(t), r(t), e.hexBinResolution)
		})), "h3Idx"), u = Object.entries(l).map(([e, t]) => ({
			h3Idx: e,
			points: t,
			sumWeight: t.reduce((e, t) => e + +i(t), 0)
		})), d = {};
		if (!e.hexBinMerge && t.hasOwnProperty("hexBinMerge") && W(e.scene), e.dataMapper.scene = e.hexBinMerge ? new fc.Object3D() : e.scene, e.dataMapper.id((e) => e.h3Idx).onCreateObj(f).onUpdateObj(p).digest(u), e.hexBinMerge) {
			let t = u.length ? (mc.mergeGeometries || mc.mergeBufferGeometries)(u.map((t) => {
				let n = e.dataMapper.getObj(t), r = n.geometry.toNonIndexed();
				n.updateMatrix(), r.applyMatrix4(n.matrix);
				let i = Js(o(t)), a = Js(s(t)), c = r.getAttribute("position").count, l = r.groups[0].count;
				return r.setAttribute("color", Zs([...Array(c)].map((e, t) => t >= l ? i : a), 4)), r;
			})) : new fc.BufferGeometry(), n = new fc.MeshLambertMaterial({
				color: 0xffffff,
				transparent: !0,
				vertexColors: !0,
				side: fc.DoubleSide
			});
			n.onBeforeCompile = (e) => {
				n.userData.shader = ac(e);
			};
			let r = new fc.Mesh(t, n);
			r.__globeObjType = "hexBinPoints", r.__data = u, e.dataMapper.clear(), W(e.scene), e.scene.add(r);
		}
		function f(e) {
			let t = new fc.Mesh();
			t.__hexCenter = us(e.h3Idx), t.__hexGeoJson = ds(e.h3Idx, !0).reverse();
			let n = t.__hexCenter[1];
			return t.__hexGeoJson.forEach((e) => {
				let t = e[0];
				Math.abs(n - t) > 170 && (e[0] += n > t ? 360 : -360);
			}), t.__globeObjType = "hexbin", t;
		}
		function p(t, n) {
			let r = (e) => {
				let n = G / (e + 1), r = t.geometry.getAttribute("position").count, i = t.geometry.getAttribute("surfaceRadius");
				i && i.count === r ? (i.array.fill(n), i.needsUpdate = !0) : t.geometry.setAttribute("surfaceRadius", Zs(Array(r).fill(n), 1));
			}, i = Math.max(0, Math.min(1, +c(n))), l = e.hexTopCurvatureResolution;
			if (t.__hexMargin !== i || t.geometry.parameters?.curvatureResolution !== l) {
				let e = (e, t, n) => e - (e - t) * n, [n, a] = t.__hexCenter, o = i === 0 ? t.__hexGeoJson : t.__hexGeoJson.map(([t, r]) => [[t, a], [r, n]].map(([t, n]) => e(t, n, i)));
				t.geometry?.dispose(), t.geometry = new Go([o], 0, G, !1, !0, !0, l), t.__hexMargin = i, t.__currentTargetD && r(t.__currentTargetD.alt);
			}
			let u = { alt: +a(n) }, f = (e) => {
				let { alt: n } = t.__currentTargetD = e;
				t.scale.x = t.scale.y = t.scale.z = 1 + n, r(n);
			}, p = t.__currentTargetD || Object.assign({}, u, { alt: -.001 });
			if (Object.keys(u).some((e) => p[e] !== u[e]) && (e.hexBinMerge || !e.hexTransitionDuration || e.hexTransitionDuration < 0 ? f(u) : e.tweenGroup.add(new Zt(p).to(u, e.hexTransitionDuration).easing(F.Quadratic.InOut).onUpdate(f).onComplete(function() {
				e.tweenGroup.remove(this);
			}).start())), !e.hexBinMerge) {
				let e = s(n), r = o(n);
				[e, r].forEach((e) => {
					if (!d.hasOwnProperty(e)) {
						let t = qs(e);
						d[e] = sc(new fc.MeshLambertMaterial({
							color: Ks(e),
							transparent: t < 1,
							opacity: t,
							side: fc.DoubleSide
						}), ac);
					}
				}), t.material = [e, r].map((e) => d[e]);
			}
		}
	}
}), gc = (e) => e * e, _c = (e) => e * Math.PI / 180;
function vc(e, t) {
	let n = Math.sqrt, r = Math.cos, i = (e) => gc(Math.sin(e / 2)), a = _c(e[1]), o = _c(t[1]), s = _c(e[0]), c = _c(t[0]);
	return 2 * Math.asin(n(i(o - a) + r(a) * r(o) * i(c - s)));
}
var yc = Math.sqrt(2 * Math.PI);
function bc(e, t) {
	return Math.exp(-gc(e / t) / 2) / (t * yc);
}
var xc = ([e, t], n = [], { lngAccessor: r = (e) => e[0], latAccessor: i = (e) => e[1], weightAccessor: a = () => 1, bandwidth: o } = {}) => {
	let s = [e, t], c = o * Math.PI / 180;
	return je(n.map((e) => {
		let t = a(e);
		return t ? bc(vc(s, [r(e), i(e)]), c) * t : 0;
	}));
}, Sc = async (e, t = [], { lngAccessor: n = (e) => e[0], latAccessor: r = (e) => e[1], weightAccessor: i = () => 1, bandwidth: a } = {}) => {
	if (!navigator?.gpu) return console.warn("WebGPU not enabled in browser. Please consider enabling it to improve performance."), e.map((e) => xc(e, t, {
		lngAccessor: n,
		latAccessor: r,
		weightAccessor: i,
		bandwidth: a
	}));
	let { Fn: o, If: s, uniform: c, storage: l, float: u, instanceIndex: d, Loop: f, sqrt: p, sin: m, cos: h, asin: g, exp: _, negate: v } = gs, y = l(new hs(new Float32Array(e.flat().map(_c)), 2), "vec2", e.length), b = l(new hs(new Float32Array(t.map((e) => [
		_c(n(e)),
		_c(r(e)),
		i(e)
	]).flat()), 3), "vec3", t.length), x = new hs(e.length, 1), S = l(x, "float", e.length), C = p(u(Math.PI).mul(2)), w = (e) => e.mul(e), T = (e) => w(m(e.div(2))), E = (e, t) => {
		let n = u(e[1]), r = u(t[1]), i = u(e[0]), a = u(t[0]);
		return u(2).mul(g(p(T(r.sub(n)).add(h(n).mul(h(r)).mul(T(a.sub(i)))))));
	}, D = (e, t) => _(v(w(e.div(t)).div(2))).div(t.mul(C)), O = c(_c(a)), k = c(_c(a * 4)), ee = c(t.length), te = o(() => {
		let e = y.element(d), t = S.element(d);
		t.assign(0), f(ee, ({ i: n }) => {
			let r = b.element(n), i = r.z;
			s(i, () => {
				let n = E(r.xy, e.xy);
				s(n && n.lessThan(k), () => {
					t.addAssign(D(n, O).mul(i));
				});
			});
		});
	})().compute(e.length), ne = new ms();
	await ne.computeAsync(te);
	let re = Array.from(new Float32Array(await ne.getArrayBufferAsync(x)));
	return ne.dispose(), re;
}, Cc = window.THREE ? window.THREE : {
	Mesh: S,
	MeshLambertMaterial: w,
	SphereGeometry: se
}, wc = 3.5, Tc = .1, Ec = 100, Dc = (e) => {
	let t = Ee(Ne(e));
	return t.opacity = Math.cbrt(e), t.formatRgb();
}, Oc = P({
	props: {
		heatmapsData: { default: [] },
		heatmapPoints: { default: (e) => e },
		heatmapPointLat: { default: (e) => e[0] },
		heatmapPointLng: { default: (e) => e[1] },
		heatmapPointWeight: { default: 1 },
		heatmapBandwidth: { default: 2.5 },
		heatmapColorFn: { default: () => Dc },
		heatmapColorSaturation: { default: 1.5 },
		heatmapBaseAltitude: { default: .01 },
		heatmapTopAltitude: {},
		heatmapsTransitionDuration: {
			default: 0,
			triggerUpdate: !1
		}
	},
	init(e, t, { tweenGroup: n }) {
		W(e), t.scene = e, t.tweenGroup = n, t.dataMapper = new $s(e, { objBindAttr: "__threeObjHeatmap" }).onCreateObj(() => {
			let e = new Cc.Mesh(new Cc.SphereGeometry(G), sc(new Cc.MeshLambertMaterial({
				vertexColors: !0,
				transparent: !0
			}), oc));
			return e.__globeObjType = "heatmap", e;
		});
	},
	update(e) {
		let t = B(e.heatmapPoints), n = B(e.heatmapPointLat), r = B(e.heatmapPointLng), i = B(e.heatmapPointWeight), a = B(e.heatmapBandwidth), o = B(e.heatmapColorFn), s = B(e.heatmapColorSaturation), c = B(e.heatmapBaseAltitude), l = B(e.heatmapTopAltitude);
		e.dataMapper.onUpdateObj((u, d) => {
			let f = a(d), p = o(d), m = s(d), h = c(d), g = l(d), _ = t(d).map((e) => {
				let t = n(e), a = r(e), { x: o, y: s, z: c } = Fs(t, a);
				return {
					x: o,
					y: s,
					z: c,
					lat: t,
					lng: a,
					weight: i(e)
				};
			}), v = Math.max(Tc, f / wc), y = Math.ceil(360 / (v || -1));
			u.geometry.parameters.widthSegments !== y && (u.geometry.dispose(), u.geometry = new Cc.SphereGeometry(G, y, y / 2)), Sc(Qs(u.geometry.getAttribute("position")).map(([e, t, n]) => {
				let { lng: r, lat: i } = Is({
					x: e,
					y: t,
					z: n
				});
				return [r, i];
			}), _, {
				latAccessor: (e) => e.lat,
				lngAccessor: (e) => e.lng,
				weightAccessor: (e) => e.weight,
				bandwidth: f
			}).then((t) => {
				let n = [...Array(Ec)].map((e, t) => Js(p(t / 99))), r = (e) => {
					let { kdeVals: t, topAlt: r, saturation: i } = u.__currentTargetD = e, a = Oe(t.map(Math.abs)) || 1e-15, o = ge([0, a / i], n);
					u.geometry.setAttribute("color", Zs(t.map((e) => o(Math.abs(e))), 4));
					let s = he([0, a], [G * (1 + h), G * (1 + (r || h))]);
					u.geometry.setAttribute("r", Zs(t.map(s)));
				}, i = {
					kdeVals: t,
					topAlt: g,
					saturation: m
				}, a = u.__currentTargetD || Object.assign({}, i, {
					kdeVals: t.map(() => 0),
					topAlt: g && h,
					saturation: .5
				});
				a.kdeVals.length !== t.length && (a.kdeVals = t.slice()), Object.keys(i).some((e) => a[e] !== i[e]) && (!e.heatmapsTransitionDuration || e.heatmapsTransitionDuration < 0 ? r(i) : e.tweenGroup.add(new Zt(a).to(i, e.heatmapsTransitionDuration).easing(F.Quadratic.InOut).onUpdate(r).onComplete(function() {
					e.tweenGroup.remove(this);
				}).start()));
			});
		}).digest(e.heatmapsData);
	}
}), kc = window.THREE ? window.THREE : {
	DoubleSide: p,
	Group: _,
	LineBasicMaterial: y,
	LineSegments: b,
	Mesh: S,
	MeshBasicMaterial: C
}, Ac = P({
	props: {
		polygonsData: { default: [] },
		polygonGeoJsonGeometry: { default: "geometry" },
		polygonSideColor: { default: () => "#ffffaa" },
		polygonSideMaterial: {},
		polygonCapColor: { default: () => "#ffffaa" },
		polygonCapMaterial: {},
		polygonStrokeColor: {},
		polygonAltitude: { default: .01 },
		polygonCapCurvatureResolution: { default: 5 },
		polygonsTransitionDuration: {
			default: 1e3,
			triggerUpdate: !1
		}
	},
	init(e, t, { tweenGroup: n }) {
		W(e), t.scene = e, t.tweenGroup = n, t.dataMapper = new $s(e, { objBindAttr: "__threeObjPolygon" }).id((e) => e.id).onCreateObj(() => {
			let e = new kc.Group();
			return e.__defaultSideMaterial = sc(new kc.MeshBasicMaterial({
				side: kc.DoubleSide,
				depthWrite: !0
			}), ac), e.__defaultCapMaterial = new kc.MeshBasicMaterial({
				side: kc.DoubleSide,
				depthWrite: !0
			}), e.add(new kc.Mesh(void 0, [e.__defaultSideMaterial, e.__defaultCapMaterial])), e.add(new kc.LineSegments(void 0, new kc.LineBasicMaterial())), e.__globeObjType = "polygon", e;
		});
	},
	update(e) {
		let t = B(e.polygonGeoJsonGeometry), n = B(e.polygonAltitude), r = B(e.polygonCapCurvatureResolution), i = B(e.polygonCapColor), a = B(e.polygonCapMaterial), o = B(e.polygonSideColor), s = B(e.polygonSideMaterial), c = B(e.polygonStrokeColor), l = [];
		e.polygonsData.forEach((e) => {
			let u = {
				data: e,
				capColor: i(e),
				capMaterial: a(e),
				sideColor: o(e),
				sideMaterial: s(e),
				strokeColor: c(e),
				altitude: +n(e),
				capCurvatureResolution: +r(e)
			}, d = t(e), f = e.__id || `${Math.round(Math.random() * 1e9)}`;
			e.__id = f, d.type === "Polygon" ? l.push({
				id: `${f}_0`,
				coords: d.coordinates,
				...u
			}) : d.type === "MultiPolygon" ? l.push(...d.coordinates.map((e, t) => ({
				id: `${f}_${t}`,
				coords: e,
				...u
			}))) : console.warn(`Unsupported GeoJson geometry type: ${d.type}. Skipping geometry...`);
		}), e.dataMapper.onUpdateObj((t, { coords: n, capColor: r, capMaterial: i, sideColor: a, sideMaterial: o, strokeColor: s, altitude: c, capCurvatureResolution: l }) => {
			let [u, d] = t.children, f = !!s;
			d.visible = f;
			let p = !!(r || i), m = !!(a || o);
			jc(u.geometry.parameters || {}, {
				polygonGeoJson: n,
				curvatureResolution: l,
				closedTop: p,
				includeSides: m
			}) || (u.geometry && u.geometry.dispose(), u.geometry = new Go(n, 0, G, !1, p, m, l)), f && (!d.geometry.parameters || d.geometry.parameters.geoJson.coordinates !== n || d.geometry.parameters.resolution !== l) && (d.geometry && d.geometry.dispose(), d.geometry = new ci({
				type: "Polygon",
				coordinates: n
			}, G, l));
			let h = m ? 0 : -1, g = p ? +!!m : -1;
			if (h >= 0 && (u.material[h] = o || t.__defaultSideMaterial), g >= 0 && (u.material[g] = i || t.__defaultCapMaterial), [[!o && a, h], [!i && r, g]].forEach(([e, t]) => {
				if (!e || t < 0) return;
				let n = u.material[t], r = qs(e);
				n.color.set(Ks(e)), n.transparent = r < 1, n.opacity = r;
			}), f) {
				let e = d.material, t = qs(s);
				e.color.set(Ks(s)), e.transparent = t < 1, e.opacity = t;
			}
			let _ = { alt: c }, v = (e) => {
				let { alt: n } = t.__currentTargetD = e;
				u.scale.x = u.scale.y = u.scale.z = 1 + n, f && (d.scale.x = d.scale.y = d.scale.z = 1 + n + 1e-4), cc(t.__defaultSideMaterial, (e) => e.uSurfaceRadius.value = G / (n + 1));
			}, y = t.__currentTargetD || Object.assign({}, _, { alt: -.001 });
			Object.keys(_).some((e) => y[e] !== _[e]) && (!e.polygonsTransitionDuration || e.polygonsTransitionDuration < 0 || y.alt === _.alt ? v(_) : e.tweenGroup.add(new Zt(y).to(_, e.polygonsTransitionDuration).easing(F.Quadratic.InOut).onUpdate(v).onComplete(function() {
				e.tweenGroup.remove(this);
			}).start()));
		}).digest(l);
	}
});
function jc(e, t, n = () => (e, t) => e === t) {
	return Object.entries(t).every(([t, r]) => e.hasOwnProperty(t) && n(t)(e[t], r));
}
var Mc = window.THREE ? window.THREE : {
	BufferGeometry: a,
	DoubleSide: p,
	Mesh: S,
	MeshLambertMaterial: w,
	Vector3: fe
}, Nc = Object.assign({}, Ie), Pc = Nc.BufferGeometryUtils || Nc, Fc = P({
	props: {
		hexPolygonsData: { default: [] },
		hexPolygonGeoJsonGeometry: { default: "geometry" },
		hexPolygonColor: { default: () => "#ffffaa" },
		hexPolygonAltitude: { default: .001 },
		hexPolygonResolution: { default: 3 },
		hexPolygonMargin: { default: .2 },
		hexPolygonUseDots: { default: !1 },
		hexPolygonCurvatureResolution: { default: 5 },
		hexPolygonDotResolution: { default: 12 },
		hexPolygonsTransitionDuration: {
			default: 0,
			triggerUpdate: !1
		}
	},
	init(e, t, { tweenGroup: n }) {
		W(e), t.scene = e, t.tweenGroup = n, t.dataMapper = new $s(e, { objBindAttr: "__threeObjHexPolygon" }).onCreateObj(() => {
			let e = new Mc.Mesh(void 0, new Mc.MeshLambertMaterial({ side: Mc.DoubleSide }));
			return e.__globeObjType = "hexPolygon", e;
		});
	},
	update(e) {
		let t = B(e.hexPolygonGeoJsonGeometry), n = B(e.hexPolygonColor), r = B(e.hexPolygonAltitude), i = B(e.hexPolygonResolution), a = B(e.hexPolygonMargin), o = B(e.hexPolygonUseDots), c = B(e.hexPolygonCurvatureResolution), l = B(e.hexPolygonDotResolution);
		e.dataMapper.onUpdateObj((u, d) => {
			let f = t(d), p = i(d), m = r(d), h = Math.max(0, Math.min(1, +a(d))), g = o(d), _ = c(d), v = l(d), y = n(d), b = qs(y);
			u.material.color.set(Ks(y)), u.material.transparent = b < 1, u.material.opacity = b;
			let x = {
				alt: m,
				margin: h,
				curvatureResolution: _
			}, S = {
				geoJson: f,
				h3Res: p
			}, C = u.__currentTargetD || Object.assign({}, x, { alt: -.001 }), w = u.__currentMemD || S;
			if (Object.keys(x).some((e) => C[e] !== x[e]) || Object.keys(S).some((e) => w[e] !== S[e])) {
				u.__currentMemD = S;
				let t = [];
				f.type === "Polygon" ? fs(f.coordinates, p, !0).forEach((e) => t.push(e)) : f.type === "MultiPolygon" ? f.coordinates.forEach((e) => fs(e, p, !0).forEach((e) => t.push(e))) : console.warn(`Unsupported GeoJson geometry type: ${f.type}. Skipping geometry...`);
				let n = t.map((e) => {
					let t = us(e), n = ds(e, !0).reverse(), r = t[1];
					return n.forEach((e) => {
						let t = e[0];
						Math.abs(r - t) > 170 && (e[0] += r > t ? 360 : -360);
					}), {
						h3Idx: e,
						hexCenter: t,
						hexGeoJson: n
					};
				}), r = (e) => {
					let { alt: t, margin: r, curvatureResolution: i } = u.__currentTargetD = e;
					u.geometry && u.geometry.dispose(), u.geometry = n.length ? (Pc.mergeGeometries || Pc.mergeBufferGeometries)(n.map((e) => {
						let [n, a] = e.hexCenter;
						if (g) {
							let i = Fs(n, a, t), o = Fs(e.hexGeoJson[0][1], e.hexGeoJson[0][0], t), c = .85 * (1 - r) * new Mc.Vector3(i.x, i.y, i.z).distanceTo(new Mc.Vector3(o.x, o.y, o.z)), l = new s(c, v);
							return l.rotateX(Ls(-n)), l.rotateY(Ls(a)), l.translate(i.x, i.y, i.z), l;
						}
						{
							let o = (e, t, n) => e - (e - t) * n;
							return new Go([r === 0 ? e.hexGeoJson : e.hexGeoJson.map(([e, t]) => [[e, a], [t, n]].map(([e, t]) => o(e, t, r)))], G, G * (1 + t), !1, !0, !1, i);
						}
					})) : new Mc.BufferGeometry();
				};
				!e.hexPolygonsTransitionDuration || e.hexPolygonsTransitionDuration < 0 ? r(x) : e.tweenGroup.add(new Zt(C).to(x, e.hexPolygonsTransitionDuration).easing(F.Quadratic.InOut).onUpdate(r).onComplete(function() {
					e.tweenGroup.remove(this);
				}).start());
			}
		}).digest(e.hexPolygonsData);
	}
}), Ic = window.THREE ? window.THREE : { Vector3: fe };
function Lc(e, t) {
	let n = (e, t) => {
		let n = e[e.length - 1];
		return [...e, ...Array(t - e.length).fill(n)];
	}, r = Math.max(e.length, t.length), i = M(...[e, t].map((e) => e.map(({ x: e, y: t, z: n }) => [
		e,
		t,
		n
	])).map((e) => n(e, r)));
	return (n) => n === 0 ? e : n === 1 ? t : i(n).map(([e, t, n]) => new Ic.Vector3(e, t, n));
}
var Rc = window.THREE ? window.THREE : {
	BufferGeometry: a,
	Color: c,
	Group: _,
	Line: v,
	NormalBlending: E,
	ShaderMaterial: oe,
	Vector3: fe
}, zc = Ta.default.default || Ta.default, Bc = P({
	props: {
		pathsData: { default: [] },
		pathPoints: { default: (e) => e },
		pathPointLat: { default: (e) => e[0] },
		pathPointLng: { default: (e) => e[1] },
		pathPointAlt: { default: .001 },
		pathResolution: { default: 2 },
		pathColor: { default: () => "#ffffaa" },
		pathStroke: {},
		pathDashLength: { default: 1 },
		pathDashGap: { default: 0 },
		pathDashInitialGap: { default: 0 },
		pathDashAnimateTime: { default: 0 },
		pathTransitionDuration: {
			default: 1e3,
			triggerUpdate: !1
		},
		rendererSize: {}
	},
	methods: {
		pauseAnimation: function(e) {
			e.ticker?.pause();
		},
		resumeAnimation: function(e) {
			e.ticker?.resume();
		},
		_destructor: function(e) {
			e.ticker?.dispose();
		}
	},
	stateInit: ({ tweenGroup: e }) => ({
		tweenGroup: e,
		ticker: new zc(),
		sharedMaterial: new Rc.ShaderMaterial({
			...ic(),
			transparent: !0,
			blending: Rc.NormalBlending
		})
	}),
	init(e, t) {
		W(e), t.scene = e, t.dataMapper = new $s(e, { objBindAttr: "__threeObjPath" }).onCreateObj(() => {
			let e = new Rc.Group();
			return e.__globeObjType = "path", e;
		}), t.ticker.onTick.add((e, n) => {
			t.dataMapper.entries().map(([, e]) => e).filter((e) => e.children.length && e.children[0].material && e.children[0].__dashAnimateStep).forEach((e) => {
				let t = e.children[0], r = t.__dashAnimateStep * n;
				if (t.type === "Line") {
					let e = t.material.uniforms.dashTranslate.value % 1e9;
					t.material.uniforms.dashTranslate.value = e + r;
				} else if (t.type === "Line2") {
					let e = t.material.dashOffset - r, n = t.material.dashSize + t.material.gapSize;
					for (; e <= -n;) e += n;
					t.material.dashOffset = e;
				}
			});
		});
	},
	update(e) {
		let t = B(e.pathPoints), n = B(e.pathPointLat), r = B(e.pathPointLng), i = B(e.pathPointAlt), a = B(e.pathStroke), o = B(e.pathColor), s = B(e.pathDashLength), c = B(e.pathDashGap), l = B(e.pathDashInitialGap), u = B(e.pathDashAnimateTime);
		e.dataMapper.onUpdateObj((h, g) => {
			let _ = a(g), v = _ != null;
			if (!h.children.length || v === (h.children[0].type === "Line")) {
				W(h);
				let t = v ? new Le(new Re(), new ze()) : new Rc.Line(new Rc.BufferGeometry(), e.sharedMaterial.clone());
				h.add(t);
			}
			let y = h.children[0], b = f(t(g), n, r, i, e.pathResolution), x = u(g);
			if (y.__dashAnimateStep = x > 0 ? 1e3 / x : 0, v) {
				y.material.resolution = e.rendererSize;
				{
					let e = s(g), t = c(g), n = l(g);
					y.material.dashed = t > 0, y.material.dashed ? y.material.defines.USE_DASH = "" : delete y.material.defines.USE_DASH, y.material.dashed && (y.material.dashScale = 1 / d(b), y.material.dashSize = e, y.material.gapSize = t, y.material.dashOffset = -n);
				}
				{
					let e = o(g);
					if (e instanceof Array) {
						let e = p(o(g), b.length - 1, 1, !1);
						y.geometry.setColors(e.array), y.material.vertexColors = !0;
					} else {
						let t = e, n = qs(t);
						y.material.color = new Rc.Color(Ks(t)), y.material.transparent = n < 1, y.material.opacity = n, y.material.vertexColors = !1;
					}
				}
				y.material.needsUpdate = !0;
			} else {
				Object.assign(y.material.uniforms, {
					dashSize: { value: s(g) },
					gapSize: { value: c(g) },
					dashOffset: { value: l(g) }
				});
				let e = p(o(g), b.length), t = m(b.length, 1, !0);
				y.geometry.getAttribute("color") && y.geometry.dispose(), y.geometry.setAttribute("color", e), y.geometry.setAttribute("relDistance", t);
			}
			let S = Lc(h.__currentTargetD && h.__currentTargetD.points || [b[0]], b), C = (e) => {
				let { stroke: t, interpolK: n } = h.__currentTargetD = e, r = h.__currentTargetD.points = S(n);
				v ? (y.geometry.setPositions([].concat(...r.map(({ x: e, y: t, z: n }) => [
					e,
					t,
					n
				]))), y.material.linewidth = t, y.material.dashed && y.computeLineDistances()) : (y.geometry.setFromPoints(r), y.geometry.computeBoundingSphere());
			}, w = {
				stroke: _,
				interpolK: 1
			}, T = Object.assign({}, h.__currentTargetD || w, { interpolK: 0 });
			Object.keys(w).some((e) => T[e] !== w[e]) && (!e.pathTransitionDuration || e.pathTransitionDuration < 0 ? C(w) : e.tweenGroup.add(new Zt(T).to(w, e.pathTransitionDuration).easing(F.Quadratic.InOut).onUpdate(C).onComplete(function() {
				e.tweenGroup.remove(this);
			}).start()));
		}).digest(e.pathsData);
		function d(e) {
			let t = 0, n;
			return e.forEach((e) => {
				n && (t += n.distanceTo(e)), n = e;
			}), t;
		}
		function f(e, t, n, r, i) {
			let a = (e, t, n) => {
				let r = [];
				for (let i = 1; i <= n; i++) r.push(e + (t - e) * i / (n + 1));
				return r;
			};
			return ((e = [], t = 1) => {
				let n = [], r = null;
				return e.forEach((e) => {
					if (r) {
						for (; Math.abs(r[1] - e[1]) > 180;) r[1] += 360 * (r[1] < e[1] ? 1 : -1);
						let i = Math.sqrt((e[0] - r[0]) ** 2 + (e[1] - r[1]) ** 2);
						if (i > t) {
							let o = Math.floor(i / t), s = a(r[0], e[0], o), c = a(r[1], e[1], o), l = a(r[2], e[2], o);
							for (let e = 0, t = s.length; e < t; e++) n.push([
								s[e],
								c[e],
								l[e]
							]);
						}
					}
					n.push(r = e);
				}), n;
			})(e.map((e) => [
				t(e),
				n(e),
				r(e)
			]), i).map(([e, t, n]) => {
				let { x: r, y: i, z: a } = Fs(e, t, n);
				return new Rc.Vector3(r, i, a);
			});
		}
		function p(e, t, n = 1, r = !0) {
			let i = t + 1, a;
			if (e instanceof Array || e instanceof Function) {
				let t = e instanceof Array ? he().domain(e.map((t, n) => n / (e.length - 1))).range(e) : e;
				a = (e) => Js(t(e), r, !0);
			} else {
				let t = Js(e, r, !0);
				a = () => t;
			}
			let o = [];
			for (let e = 0, t = i; e < t; e++) {
				let r = a(e / (t - 1));
				for (let e = 0; e < n; e++) o.push(r);
			}
			return Zs(o, r ? 4 : 3);
		}
		function m(e, t = 1, n = !1) {
			let r = e + 1, i = [];
			for (let e = 0, n = r; e < n; e++) {
				let r = e / (n - 1);
				for (let e = 0; e < t; e++) i.push(r);
			}
			return n && i.reverse(), Zs(i, 1);
		}
	}
}), Vc = window.THREE ? window.THREE : {
	Euler: m,
	Mesh: S,
	MeshLambertMaterial: w,
	SphereGeometry: se
}, Hc = P({
	props: {
		tilesData: { default: [] },
		tileLat: { default: "lat" },
		tileLng: { default: "lng" },
		tileAltitude: { default: .01 },
		tileWidth: { default: 1 },
		tileHeight: { default: 1 },
		tileUseGlobeProjection: { default: !0 },
		tileMaterial: { default: () => new Vc.MeshLambertMaterial({
			color: "#ffbb88",
			opacity: .4,
			transparent: !0
		}) },
		tileCurvatureResolution: { default: 5 },
		tilesTransitionDuration: {
			default: 1e3,
			triggerUpdate: !1
		}
	},
	init(e, t, { tweenGroup: n }) {
		W(e), t.scene = e, t.tweenGroup = n, t.dataMapper = new $s(e, { objBindAttr: "__threeObjTile" }).onCreateObj(() => {
			let e = new Vc.Mesh();
			return e.__globeObjType = "tile", e;
		});
	},
	update(e) {
		let t = B(e.tileLat), n = B(e.tileLng), r = B(e.tileAltitude), i = B(e.tileWidth), a = B(e.tileHeight), o = B(e.tileUseGlobeProjection), s = B(e.tileMaterial), c = B(e.tileCurvatureResolution);
		e.dataMapper.onUpdateObj((l, u) => {
			l.material = s(u);
			let d = o(u), f = c(u), p = (e) => {
				let { lat: t, lng: n, alt: r, width: i, height: a } = l.__currentTargetD = e, o = Uc(n), s = Uc(-t);
				l.geometry && l.geometry.dispose(), l.geometry = new Vc.SphereGeometry(G * (1 + r), Math.ceil(i / (f || -1)), Math.ceil(a / (f || -1)), Uc(90 - i / 2) + (d ? o : 0), Uc(i), Uc(90 - a / 2) + (d ? s : 0), Uc(a)), d || l.setRotationFromEuler(new Vc.Euler(s, o, 0, "YXZ"));
			}, m = {
				lat: +t(u),
				lng: +n(u),
				alt: +r(u),
				width: +i(u),
				height: +a(u)
			}, h = l.__currentTargetD || Object.assign({}, m, {
				width: 0,
				height: 0
			});
			Object.keys(m).some((e) => h[e] !== m[e]) && (!e.tilesTransitionDuration || e.tilesTransitionDuration < 0 ? p(m) : e.tweenGroup.add(new Zt(h).to(m, e.tilesTransitionDuration).easing(F.Quadratic.InOut).onUpdate(p).onComplete(function() {
				e.tweenGroup.remove(this);
			}).start()));
		}).digest(e.tilesData);
	}
}), Uc = (e) => e * Math.PI / 180, Wc = window.THREE ? window.THREE : {
	BufferGeometry: a,
	Color: c,
	Points: k,
	PointsMaterial: ee
}, Gc = P({
	props: {
		particlesData: { default: [] },
		particlesList: { default: (e) => e },
		particleLat: { default: "lat" },
		particleLng: { default: "lng" },
		particleAltitude: { default: .01 },
		particlesSize: { default: .5 },
		particlesSizeAttenuation: { default: !0 },
		particlesColor: { default: () => "white" },
		particlesTexture: {}
	},
	init(e, t) {
		W(e), t.scene = e, t.dataMapper = new $s(e, { objBindAttr: "__threeObjParticles" }).onCreateObj(() => {
			let e = new Wc.Points(new Wc.BufferGeometry(), new Wc.PointsMaterial());
			return e.__globeObjType = "particles", e;
		}).onUpdateObj((e, n) => {
			let r = B(t.particlesList), i = B(t.particleLat), a = B(t.particleLng), o = B(t.particleAltitude);
			e.geometry.setAttribute("position", Zs(r(n).map((e) => Object.values(Fs(i(e), a(e), o(e)))), 3));
		});
	},
	update(e, t) {
		[
			"particlesData",
			"particlesList",
			"particleLat",
			"particleLng",
			"particleAltitude"
		].some((e) => t.hasOwnProperty(e)) && e.dataMapper.digest(e.particlesData);
		let n = B(e.particlesColor), r = B(e.particlesSize), i = B(e.particlesSizeAttenuation), a = B(e.particlesTexture);
		e.dataMapper.entries().forEach(([t, o]) => {
			if (o.material.size = r(t), o.material.sizeAttenuation = i(t), e.particlesTexture) o.material.color = new Wc.Color(0xffffff), o.material.transparent = !1, o.material.alphaTest = .5, o.material.map = a(t);
			else {
				let e = n(t), r = qs(e);
				o.material.color = new Wc.Color(Ks(e)), o.material.transparent = r < 1, o.material.opacity = r, o.material.alphaTest = 0;
			}
		});
	}
}), Kc = window.THREE ? window.THREE : { BufferGeometry: a }, qc = class extends Kc.BufferGeometry {
	constructor(e = 1, t = 32) {
		super(), this.type = "CircleLineGeometry", this.parameters = {
			radius: e,
			segmentCount: t
		};
		let n = [];
		for (let r = 0; r <= t; r++) {
			let i = (r / t - .25) * Math.PI * 2;
			n.push({
				x: Math.cos(i) * e,
				y: Math.sin(i) * e,
				z: 0
			});
		}
		this.setFromPoints(n);
	}
}, Jc = window.THREE ? window.THREE : {
	Color: c,
	Group: _,
	Line: v,
	LineBasicMaterial: y,
	Vector3: fe
}, Yc = Ta.default.default || Ta.default, Xc = P({
	props: {
		ringsData: { default: [] },
		ringLat: { default: "lat" },
		ringLng: { default: "lng" },
		ringAltitude: { default: .0015 },
		ringColor: {
			default: () => "#ffffaa",
			triggerUpdate: !1
		},
		ringResolution: {
			default: 64,
			triggerUpdate: !1
		},
		ringMaxRadius: {
			default: 2,
			triggerUpdate: !1
		},
		ringPropagationSpeed: {
			default: 1,
			triggerUpdate: !1
		},
		ringRepeatPeriod: {
			default: 700,
			triggerUpdate: !1
		}
	},
	methods: {
		pauseAnimation: function(e) {
			e.ticker?.pause();
		},
		resumeAnimation: function(e) {
			e.ticker?.resume();
		},
		_destructor: function(e) {
			e.ticker?.dispose();
		}
	},
	init(e, t, { tweenGroup: n }) {
		W(e), t.scene = e, t.tweenGroup = n, t.dataMapper = new $s(e, {
			objBindAttr: "__threeObjRing",
			removeDelay: 3e4
		}).onCreateObj(() => {
			let e = new Jc.Group();
			return e.__globeObjType = "ring", e;
		}), t.ticker = new Yc(), t.ticker.onTick.add((e) => {
			if (!t.ringsData.length) return;
			let n = B(t.ringColor), r = B(t.ringAltitude), i = B(t.ringMaxRadius), a = B(t.ringPropagationSpeed), o = B(t.ringRepeatPeriod);
			t.dataMapper.entries().filter(([, e]) => e).forEach(([s, c]) => {
				if ((c.__nextRingTime || 0) <= e) {
					let l = o(s) / 1e3;
					c.__nextRingTime = e + (l <= 0 ? 1e400 : l);
					let u = new Jc.Line(new qc(1, t.ringResolution), new Jc.LineBasicMaterial()), d = n(s), f = d instanceof Array || d instanceof Function, p;
					f ? d instanceof Array ? (p = he().domain(d.map((e, t) => t / (d.length - 1))).range(d), u.material.transparent = d.some((e) => qs(e) < 1)) : (p = d, u.material.transparent = !0) : (u.material.color = new Jc.Color(Ks(d)), Ys(u.material, qs(d)));
					let m = G * (1 + r(s)), h = i(s), g = h * Math.PI / 180, _ = a(s), v = _ <= 0, y = ({ t: e }) => {
						let t = (v ? 1 - e : e) * g;
						if (u.scale.x = u.scale.y = m * Math.sin(t), u.position.z = m * (1 - Math.cos(t)), f) {
							let t = p(e);
							u.material.color = new Jc.Color(Ks(t)), u.material.transparent && (u.material.opacity = qs(t));
						}
					};
					if (_ === 0) y({ t: 0 }), c.add(u);
					else {
						let e = Math.abs(h / _) * 1e3;
						t.tweenGroup.add(new Zt({ t: 0 }).to({ t: 1 }, e).onUpdate(y).onStart(() => c.add(u)).onComplete(function() {
							t.tweenGroup.remove(this), c.remove(u), Ms(u);
						}).start());
					}
				}
			});
		});
	},
	update(e) {
		let t = B(e.ringLat), n = B(e.ringLng), r = B(e.ringAltitude), i = e.scene.localToWorld(new Jc.Vector3(0, 0, 0));
		e.dataMapper.onUpdateObj((e, a) => {
			let o = t(a), s = n(a), c = r(a);
			Object.assign(e.position, Fs(o, s, c)), e.lookAt(i);
		}).digest(e.ringsData);
	}
}), Zc = {
	glyphs: {
		0: {
			x_min: 73,
			x_max: 715,
			ha: 792,
			o: "m 394 -29 q 153 129 242 -29 q 73 479 73 272 q 152 829 73 687 q 394 989 241 989 q 634 829 545 989 q 715 479 715 684 q 635 129 715 270 q 394 -29 546 -29 m 394 89 q 546 211 489 89 q 598 479 598 322 q 548 748 598 640 q 394 871 491 871 q 241 748 298 871 q 190 479 190 637 q 239 211 190 319 q 394 89 296 89 "
		},
		1: {
			x_min: 215.671875,
			x_max: 574,
			ha: 792,
			o: "m 574 0 l 442 0 l 442 697 l 215 697 l 215 796 q 386 833 330 796 q 475 986 447 875 l 574 986 l 574 0 "
		},
		2: {
			x_min: 59,
			x_max: 731,
			ha: 792,
			o: "m 731 0 l 59 0 q 197 314 59 188 q 457 487 199 315 q 598 691 598 580 q 543 819 598 772 q 411 867 488 867 q 272 811 328 867 q 209 630 209 747 l 81 630 q 182 901 81 805 q 408 986 271 986 q 629 909 536 986 q 731 694 731 826 q 613 449 731 541 q 378 316 495 383 q 201 122 235 234 l 731 122 l 731 0 "
		},
		3: {
			x_min: 54,
			x_max: 737,
			ha: 792,
			o: "m 737 284 q 635 55 737 141 q 399 -25 541 -25 q 156 52 248 -25 q 54 308 54 140 l 185 308 q 245 147 185 202 q 395 96 302 96 q 539 140 484 96 q 602 280 602 190 q 510 429 602 390 q 324 454 451 454 l 324 565 q 487 584 441 565 q 565 719 565 617 q 515 835 565 791 q 395 879 466 879 q 255 824 307 879 q 203 661 203 769 l 78 661 q 166 909 78 822 q 387 992 250 992 q 603 921 513 992 q 701 723 701 844 q 669 607 701 656 q 578 524 637 558 q 696 434 655 499 q 737 284 737 369 "
		},
		4: {
			x_min: 48,
			x_max: 742.453125,
			ha: 792,
			o: "m 742 243 l 602 243 l 602 0 l 476 0 l 476 243 l 48 243 l 48 368 l 476 958 l 602 958 l 602 354 l 742 354 l 742 243 m 476 354 l 476 792 l 162 354 l 476 354 "
		},
		5: {
			x_min: 54.171875,
			x_max: 738,
			ha: 792,
			o: "m 738 314 q 626 60 738 153 q 382 -23 526 -23 q 155 47 248 -23 q 54 256 54 125 l 183 256 q 259 132 204 174 q 382 91 314 91 q 533 149 471 91 q 602 314 602 213 q 538 469 602 411 q 386 528 475 528 q 284 506 332 528 q 197 439 237 484 l 81 439 l 159 958 l 684 958 l 684 840 l 254 840 l 214 579 q 306 627 258 612 q 407 643 354 643 q 636 552 540 643 q 738 314 738 457 "
		},
		6: {
			x_min: 53,
			x_max: 739,
			ha: 792,
			o: "m 739 312 q 633 62 739 162 q 400 -31 534 -31 q 162 78 257 -31 q 53 439 53 206 q 178 859 53 712 q 441 986 284 986 q 643 912 559 986 q 732 713 732 833 l 601 713 q 544 830 594 786 q 426 875 494 875 q 268 793 331 875 q 193 517 193 697 q 301 597 240 570 q 427 624 362 624 q 643 540 552 624 q 739 312 739 451 m 603 298 q 540 461 603 400 q 404 516 484 516 q 268 461 323 516 q 207 300 207 401 q 269 137 207 198 q 405 83 325 83 q 541 137 486 83 q 603 298 603 197 "
		},
		7: {
			x_min: 58.71875,
			x_max: 730.953125,
			ha: 792,
			o: "m 730 839 q 469 448 560 641 q 335 0 378 255 l 192 0 q 328 441 235 252 q 593 830 421 630 l 58 830 l 58 958 l 730 958 l 730 839 "
		},
		8: {
			x_min: 55,
			x_max: 736,
			ha: 792,
			o: "m 571 527 q 694 424 652 491 q 736 280 736 358 q 648 71 736 158 q 395 -26 551 -26 q 142 69 238 -26 q 55 279 55 157 q 96 425 55 359 q 220 527 138 491 q 120 615 153 562 q 88 726 88 668 q 171 904 88 827 q 395 986 261 986 q 618 905 529 986 q 702 727 702 830 q 670 616 702 667 q 571 527 638 565 m 394 565 q 519 610 475 565 q 563 717 563 655 q 521 823 563 781 q 392 872 474 872 q 265 824 312 872 q 224 720 224 783 q 265 613 224 656 q 394 565 312 565 m 395 91 q 545 150 488 91 q 597 280 597 204 q 546 408 597 355 q 395 465 492 465 q 244 408 299 465 q 194 280 194 356 q 244 150 194 203 q 395 91 299 91 "
		},
		9: {
			x_min: 53,
			x_max: 739,
			ha: 792,
			o: "m 739 524 q 619 94 739 241 q 362 -32 516 -32 q 150 47 242 -32 q 59 244 59 126 l 191 244 q 246 129 191 176 q 373 82 301 82 q 526 161 466 82 q 597 440 597 255 q 363 334 501 334 q 130 432 216 334 q 53 650 53 521 q 134 880 53 786 q 383 986 226 986 q 659 841 566 986 q 739 524 739 719 m 388 449 q 535 514 480 449 q 585 658 585 573 q 535 805 585 744 q 388 873 480 873 q 242 809 294 873 q 191 658 191 745 q 239 514 191 572 q 388 449 292 449 "
		},
		ο: {
			x_min: 0,
			x_max: 712,
			ha: 815,
			o: "m 356 -25 q 96 88 192 -25 q 0 368 0 201 q 92 642 0 533 q 356 761 192 761 q 617 644 517 761 q 712 368 712 533 q 619 91 712 201 q 356 -25 520 -25 m 356 85 q 527 175 465 85 q 583 369 583 255 q 528 562 583 484 q 356 651 466 651 q 189 560 250 651 q 135 369 135 481 q 187 177 135 257 q 356 85 250 85 "
		},
		S: {
			x_min: 0,
			x_max: 788,
			ha: 890,
			o: "m 788 291 q 662 54 788 144 q 397 -26 550 -26 q 116 68 226 -26 q 0 337 0 168 l 131 337 q 200 152 131 220 q 384 85 269 85 q 557 129 479 85 q 650 270 650 183 q 490 429 650 379 q 194 513 341 470 q 33 739 33 584 q 142 964 33 881 q 388 1041 242 1041 q 644 957 543 1041 q 756 716 756 867 l 625 716 q 561 874 625 816 q 395 933 497 933 q 243 891 309 933 q 164 759 164 841 q 325 609 164 656 q 625 526 475 568 q 788 291 788 454 "
		},
		"¦": {
			x_min: 343,
			x_max: 449,
			ha: 792,
			o: "m 449 462 l 343 462 l 343 986 l 449 986 l 449 462 m 449 -242 l 343 -242 l 343 280 l 449 280 l 449 -242 "
		},
		"/": {
			x_min: 183.25,
			x_max: 608.328125,
			ha: 792,
			o: "m 608 1041 l 266 -129 l 183 -129 l 520 1041 l 608 1041 "
		},
		Τ: {
			x_min: -.4375,
			x_max: 777.453125,
			ha: 839,
			o: "m 777 893 l 458 893 l 458 0 l 319 0 l 319 892 l 0 892 l 0 1013 l 777 1013 l 777 893 "
		},
		y: {
			x_min: 0,
			x_max: 684.78125,
			ha: 771,
			o: "m 684 738 l 388 -83 q 311 -216 356 -167 q 173 -279 252 -279 q 97 -266 133 -279 l 97 -149 q 132 -155 109 -151 q 168 -160 155 -160 q 240 -114 213 -160 q 274 -26 248 -98 l 0 738 l 137 737 l 341 139 l 548 737 l 684 738 "
		},
		Π: {
			x_min: 0,
			x_max: 803,
			ha: 917,
			o: "m 803 0 l 667 0 l 667 886 l 140 886 l 140 0 l 0 0 l 0 1012 l 803 1012 l 803 0 "
		},
		ΐ: {
			x_min: -111,
			x_max: 339,
			ha: 361,
			o: "m 339 800 l 229 800 l 229 925 l 339 925 l 339 800 m -1 800 l -111 800 l -111 925 l -1 925 l -1 800 m 284 3 q 233 -10 258 -5 q 182 -15 207 -15 q 85 26 119 -15 q 42 200 42 79 l 42 737 l 167 737 l 168 215 q 172 141 168 157 q 226 101 183 101 q 248 103 239 101 q 284 112 257 104 l 284 3 m 302 1040 l 113 819 l 30 819 l 165 1040 l 302 1040 "
		},
		g: {
			x_min: 0,
			x_max: 686,
			ha: 838,
			o: "m 686 34 q 586 -213 686 -121 q 331 -306 487 -306 q 131 -252 216 -306 q 31 -84 31 -190 l 155 -84 q 228 -174 166 -138 q 345 -207 284 -207 q 514 -109 454 -207 q 564 89 564 -27 q 461 6 521 36 q 335 -23 401 -23 q 88 100 184 -23 q 0 370 0 215 q 87 634 0 522 q 330 758 183 758 q 457 728 398 758 q 564 644 515 699 l 564 737 l 686 737 l 686 34 m 582 367 q 529 560 582 481 q 358 652 468 652 q 189 561 250 652 q 135 369 135 482 q 189 176 135 255 q 361 85 251 85 q 529 176 468 85 q 582 367 582 255 "
		},
		"²": {
			x_min: 0,
			x_max: 442,
			ha: 539,
			o: "m 442 383 l 0 383 q 91 566 0 492 q 260 668 176 617 q 354 798 354 727 q 315 875 354 845 q 227 905 277 905 q 136 869 173 905 q 99 761 99 833 l 14 761 q 82 922 14 864 q 232 974 141 974 q 379 926 316 974 q 442 797 442 878 q 351 635 442 704 q 183 539 321 611 q 92 455 92 491 l 442 455 l 442 383 "
		},
		"–": {
			x_min: 0,
			x_max: 705.5625,
			ha: 803,
			o: "m 705 334 l 0 334 l 0 410 l 705 410 l 705 334 "
		},
		Κ: {
			x_min: 0,
			x_max: 819.5625,
			ha: 893,
			o: "m 819 0 l 650 0 l 294 509 l 139 356 l 139 0 l 0 0 l 0 1013 l 139 1013 l 139 526 l 626 1013 l 809 1013 l 395 600 l 819 0 "
		},
		ƒ: {
			x_min: -46.265625,
			x_max: 392,
			ha: 513,
			o: "m 392 651 l 259 651 l 79 -279 l -46 -278 l 134 651 l 14 651 l 14 751 l 135 751 q 151 948 135 900 q 304 1041 185 1041 q 334 1040 319 1041 q 392 1034 348 1039 l 392 922 q 337 931 360 931 q 271 883 287 931 q 260 793 260 853 l 260 751 l 392 751 l 392 651 "
		},
		e: {
			x_min: 0,
			x_max: 714,
			ha: 813,
			o: "m 714 326 l 140 326 q 200 157 140 227 q 359 87 260 87 q 488 130 431 87 q 561 245 545 174 l 697 245 q 577 48 670 123 q 358 -26 484 -26 q 97 85 195 -26 q 0 363 0 197 q 94 642 0 529 q 358 765 195 765 q 626 627 529 765 q 714 326 714 503 m 576 429 q 507 583 564 522 q 355 650 445 650 q 206 583 266 650 q 140 429 152 522 l 576 429 "
		},
		ό: {
			x_min: 0,
			x_max: 712,
			ha: 815,
			o: "m 356 -25 q 94 91 194 -25 q 0 368 0 202 q 92 642 0 533 q 356 761 192 761 q 617 644 517 761 q 712 368 712 533 q 619 91 712 201 q 356 -25 520 -25 m 356 85 q 527 175 465 85 q 583 369 583 255 q 528 562 583 484 q 356 651 466 651 q 189 560 250 651 q 135 369 135 481 q 187 177 135 257 q 356 85 250 85 m 576 1040 l 387 819 l 303 819 l 438 1040 l 576 1040 "
		},
		J: {
			x_min: 0,
			x_max: 588,
			ha: 699,
			o: "m 588 279 q 287 -26 588 -26 q 58 73 126 -26 q 0 327 0 158 l 133 327 q 160 172 133 227 q 288 96 198 96 q 426 171 391 96 q 449 336 449 219 l 449 1013 l 588 1013 l 588 279 "
		},
		"»": {
			x_min: -1,
			x_max: 503,
			ha: 601,
			o: "m 503 302 l 280 136 l 281 256 l 429 373 l 281 486 l 280 608 l 503 440 l 503 302 m 221 302 l 0 136 l 0 255 l 145 372 l 0 486 l -1 608 l 221 440 l 221 302 "
		},
		"©": {
			x_min: -3,
			x_max: 1008,
			ha: 1106,
			o: "m 502 -7 q 123 151 263 -7 q -3 501 -3 294 q 123 851 -3 706 q 502 1011 263 1011 q 881 851 739 1011 q 1008 501 1008 708 q 883 151 1008 292 q 502 -7 744 -7 m 502 60 q 830 197 709 60 q 940 501 940 322 q 831 805 940 681 q 502 944 709 944 q 174 805 296 944 q 65 501 65 680 q 173 197 65 320 q 502 60 294 60 m 741 394 q 661 246 731 302 q 496 190 591 190 q 294 285 369 190 q 228 497 228 370 q 295 714 228 625 q 499 813 370 813 q 656 762 588 813 q 733 625 724 711 l 634 625 q 589 704 629 673 q 498 735 550 735 q 377 666 421 735 q 334 504 334 597 q 374 340 334 408 q 490 272 415 272 q 589 304 549 272 q 638 394 628 337 l 741 394 "
		},
		ώ: {
			x_min: 0,
			x_max: 922,
			ha: 1030,
			o: "m 687 1040 l 498 819 l 415 819 l 549 1040 l 687 1040 m 922 339 q 856 97 922 203 q 650 -26 780 -26 q 538 9 587 -26 q 461 103 489 44 q 387 12 436 46 q 277 -22 339 -22 q 69 97 147 -22 q 0 338 0 202 q 45 551 0 444 q 161 737 84 643 l 302 737 q 175 552 219 647 q 124 336 124 446 q 155 179 124 248 q 275 88 197 88 q 375 163 341 88 q 400 294 400 219 l 400 572 l 524 572 l 524 294 q 561 135 524 192 q 643 88 591 88 q 762 182 719 88 q 797 341 797 257 q 745 555 797 450 q 619 737 705 637 l 760 737 q 874 551 835 640 q 922 339 922 444 "
		},
		"^": {
			x_min: 193.0625,
			x_max: 598.609375,
			ha: 792,
			o: "m 598 772 l 515 772 l 395 931 l 277 772 l 193 772 l 326 1013 l 462 1013 l 598 772 "
		},
		"«": {
			x_min: 0,
			x_max: 507.203125,
			ha: 604,
			o: "m 506 136 l 284 302 l 284 440 l 506 608 l 507 485 l 360 371 l 506 255 l 506 136 m 222 136 l 0 302 l 0 440 l 222 608 l 221 486 l 73 373 l 222 256 l 222 136 "
		},
		D: {
			x_min: 0,
			x_max: 828,
			ha: 935,
			o: "m 389 1013 q 714 867 593 1013 q 828 521 828 729 q 712 161 828 309 q 382 0 587 0 l 0 0 l 0 1013 l 389 1013 m 376 124 q 607 247 523 124 q 681 510 681 355 q 607 771 681 662 q 376 896 522 896 l 139 896 l 139 124 l 376 124 "
		},
		"∙": {
			x_min: 0,
			x_max: 142,
			ha: 239,
			o: "m 142 585 l 0 585 l 0 738 l 142 738 l 142 585 "
		},
		ÿ: {
			x_min: 0,
			x_max: 47,
			ha: 125,
			o: "m 47 3 q 37 -7 47 -7 q 28 0 30 -7 q 39 -4 32 -4 q 45 3 45 -1 l 37 0 q 28 9 28 0 q 39 19 28 19 l 47 16 l 47 19 l 47 3 m 37 1 q 44 8 44 1 q 37 16 44 16 q 30 8 30 16 q 37 1 30 1 m 26 1 l 23 22 l 14 0 l 3 22 l 3 3 l 0 25 l 13 1 l 22 25 l 26 1 "
		},
		w: {
			x_min: 0,
			x_max: 1009.71875,
			ha: 1100,
			o: "m 1009 738 l 783 0 l 658 0 l 501 567 l 345 0 l 222 0 l 0 738 l 130 738 l 284 174 l 432 737 l 576 738 l 721 173 l 881 737 l 1009 738 "
		},
		$: {
			x_min: 0,
			x_max: 700,
			ha: 793,
			o: "m 664 717 l 542 717 q 490 825 531 785 q 381 872 450 865 l 381 551 q 620 446 540 522 q 700 241 700 370 q 618 45 700 116 q 381 -25 536 -25 l 381 -152 l 307 -152 l 307 -25 q 81 62 162 -25 q 0 297 0 149 l 124 297 q 169 146 124 204 q 307 81 215 89 l 307 441 q 80 536 148 469 q 13 725 13 603 q 96 910 13 839 q 307 982 180 982 l 307 1077 l 381 1077 l 381 982 q 574 917 494 982 q 664 717 664 845 m 307 565 l 307 872 q 187 831 233 872 q 142 724 142 791 q 180 618 142 656 q 307 565 218 580 m 381 76 q 562 237 562 96 q 517 361 562 313 q 381 423 472 409 l 381 76 "
		},
		"\\": {
			x_min: -.015625,
			x_max: 425.0625,
			ha: 522,
			o: "m 425 -129 l 337 -129 l 0 1041 l 83 1041 l 425 -129 "
		},
		µ: {
			x_min: 0,
			x_max: 697.21875,
			ha: 747,
			o: "m 697 -4 q 629 -14 658 -14 q 498 97 513 -14 q 422 9 470 41 q 313 -23 374 -23 q 207 4 258 -23 q 119 81 156 32 l 119 -278 l 0 -278 l 0 738 l 124 738 l 124 343 q 165 173 124 246 q 308 83 216 83 q 452 178 402 83 q 493 359 493 255 l 493 738 l 617 738 l 617 214 q 623 136 617 160 q 673 92 637 92 q 697 96 684 92 l 697 -4 "
		},
		Ι: {
			x_min: 42,
			x_max: 181,
			ha: 297,
			o: "m 181 0 l 42 0 l 42 1013 l 181 1013 l 181 0 "
		},
		Ύ: {
			x_min: 0,
			x_max: 1144.5,
			ha: 1214,
			o: "m 1144 1012 l 807 416 l 807 0 l 667 0 l 667 416 l 325 1012 l 465 1012 l 736 533 l 1004 1012 l 1144 1012 m 277 1040 l 83 799 l 0 799 l 140 1040 l 277 1040 "
		},
		"’": {
			x_min: 0,
			x_max: 139,
			ha: 236,
			o: "m 139 851 q 102 737 139 784 q 0 669 65 690 l 0 734 q 59 787 42 741 q 72 873 72 821 l 0 873 l 0 1013 l 139 1013 l 139 851 "
		},
		Ν: {
			x_min: 0,
			x_max: 801,
			ha: 915,
			o: "m 801 0 l 651 0 l 131 822 l 131 0 l 0 0 l 0 1013 l 151 1013 l 670 191 l 670 1013 l 801 1013 l 801 0 "
		},
		"-": {
			x_min: 8.71875,
			x_max: 350.390625,
			ha: 478,
			o: "m 350 317 l 8 317 l 8 428 l 350 428 l 350 317 "
		},
		Q: {
			x_min: 0,
			x_max: 968,
			ha: 1072,
			o: "m 954 5 l 887 -79 l 744 35 q 622 -11 687 2 q 483 -26 556 -26 q 127 130 262 -26 q 0 504 0 279 q 127 880 0 728 q 484 1041 262 1041 q 841 884 708 1041 q 968 507 968 735 q 933 293 968 398 q 832 104 899 188 l 954 5 m 723 191 q 802 330 777 248 q 828 499 828 412 q 744 790 828 673 q 483 922 650 922 q 228 791 322 922 q 142 505 142 673 q 227 221 142 337 q 487 91 323 91 q 632 123 566 91 l 520 215 l 587 301 l 723 191 "
		},
		ς: {
			x_min: 1,
			x_max: 676.28125,
			ha: 740,
			o: "m 676 460 l 551 460 q 498 595 542 546 q 365 651 448 651 q 199 578 263 651 q 136 401 136 505 q 266 178 136 241 q 508 106 387 142 q 640 -50 640 62 q 625 -158 640 -105 q 583 -278 611 -211 l 465 -278 q 498 -182 490 -211 q 515 -80 515 -126 q 381 12 515 -15 q 134 91 197 51 q 1 388 1 179 q 100 651 1 542 q 354 761 199 761 q 587 680 498 761 q 676 460 676 599 "
		},
		M: {
			x_min: 0,
			x_max: 954,
			ha: 1067,
			o: "m 954 0 l 819 0 l 819 869 l 537 0 l 405 0 l 128 866 l 128 0 l 0 0 l 0 1013 l 200 1013 l 472 160 l 757 1013 l 954 1013 l 954 0 "
		},
		Ψ: {
			x_min: 0,
			x_max: 1006,
			ha: 1094,
			o: "m 1006 678 q 914 319 1006 429 q 571 200 814 200 l 571 0 l 433 0 l 433 200 q 92 319 194 200 q 0 678 0 429 l 0 1013 l 139 1013 l 139 679 q 191 417 139 492 q 433 326 255 326 l 433 1013 l 571 1013 l 571 326 l 580 326 q 813 423 747 326 q 868 679 868 502 l 868 1013 l 1006 1013 l 1006 678 "
		},
		C: {
			x_min: 0,
			x_max: 886,
			ha: 944,
			o: "m 886 379 q 760 87 886 201 q 455 -26 634 -26 q 112 136 236 -26 q 0 509 0 283 q 118 882 0 737 q 469 1041 245 1041 q 748 955 630 1041 q 879 708 879 859 l 745 708 q 649 862 724 805 q 473 920 573 920 q 219 791 312 920 q 136 509 136 675 q 217 229 136 344 q 470 99 311 99 q 672 179 591 99 q 753 379 753 259 l 886 379 "
		},
		"!": {
			x_min: 0,
			x_max: 138,
			ha: 236,
			o: "m 138 684 q 116 409 138 629 q 105 244 105 299 l 33 244 q 16 465 33 313 q 0 684 0 616 l 0 1013 l 138 1013 l 138 684 m 138 0 l 0 0 l 0 151 l 138 151 l 138 0 "
		},
		"{": {
			x_min: 0,
			x_max: 480.5625,
			ha: 578,
			o: "m 480 -286 q 237 -213 303 -286 q 187 -45 187 -159 q 194 48 187 -15 q 201 141 201 112 q 164 264 201 225 q 0 314 118 314 l 0 417 q 164 471 119 417 q 201 605 201 514 q 199 665 201 644 q 193 772 193 769 q 241 941 193 887 q 480 1015 308 1015 l 480 915 q 336 866 375 915 q 306 742 306 828 q 310 662 306 717 q 314 577 314 606 q 288 452 314 500 q 176 365 256 391 q 289 275 257 337 q 314 143 314 226 q 313 84 314 107 q 310 -11 310 -5 q 339 -131 310 -94 q 480 -182 377 -182 l 480 -286 "
		},
		X: {
			x_min: -.015625,
			x_max: 854.15625,
			ha: 940,
			o: "m 854 0 l 683 0 l 423 409 l 166 0 l 0 0 l 347 519 l 18 1013 l 186 1013 l 428 637 l 675 1013 l 836 1013 l 504 520 l 854 0 "
		},
		"#": {
			x_min: 0,
			x_max: 963.890625,
			ha: 1061,
			o: "m 963 690 l 927 590 l 719 590 l 655 410 l 876 410 l 840 310 l 618 310 l 508 -3 l 393 -2 l 506 309 l 329 310 l 215 -2 l 102 -3 l 212 310 l 0 310 l 36 410 l 248 409 l 312 590 l 86 590 l 120 690 l 347 690 l 459 1006 l 573 1006 l 462 690 l 640 690 l 751 1006 l 865 1006 l 754 690 l 963 690 m 606 590 l 425 590 l 362 410 l 543 410 l 606 590 "
		},
		ι: {
			x_min: 42,
			x_max: 284,
			ha: 361,
			o: "m 284 3 q 233 -10 258 -5 q 182 -15 207 -15 q 85 26 119 -15 q 42 200 42 79 l 42 738 l 167 738 l 168 215 q 172 141 168 157 q 226 101 183 101 q 248 103 239 101 q 284 112 257 104 l 284 3 "
		},
		Ά: {
			x_min: 0,
			x_max: 906.953125,
			ha: 982,
			o: "m 283 1040 l 88 799 l 5 799 l 145 1040 l 283 1040 m 906 0 l 756 0 l 650 303 l 251 303 l 143 0 l 0 0 l 376 1012 l 529 1012 l 906 0 m 609 421 l 452 866 l 293 421 l 609 421 "
		},
		")": {
			x_min: 0,
			x_max: 318,
			ha: 415,
			o: "m 318 365 q 257 25 318 191 q 87 -290 197 -141 l 0 -290 q 140 21 93 -128 q 193 360 193 189 q 141 704 193 537 q 0 1024 97 850 l 87 1024 q 257 706 197 871 q 318 365 318 542 "
		},
		ε: {
			x_min: 0,
			x_max: 634.71875,
			ha: 714,
			o: "m 634 234 q 527 38 634 110 q 300 -25 433 -25 q 98 29 183 -25 q 0 204 0 93 q 37 314 0 265 q 128 390 67 353 q 56 460 82 419 q 26 555 26 505 q 114 712 26 654 q 295 763 191 763 q 499 700 416 763 q 589 515 589 631 l 478 515 q 419 618 464 580 q 307 657 374 657 q 207 630 253 657 q 151 547 151 598 q 238 445 151 469 q 389 434 280 434 l 389 331 l 349 331 q 206 315 255 331 q 125 210 125 287 q 183 107 125 145 q 302 76 233 76 q 436 117 379 76 q 509 234 493 159 l 634 234 "
		},
		Δ: {
			x_min: 0,
			x_max: 952.78125,
			ha: 1028,
			o: "m 952 0 l 0 0 l 400 1013 l 551 1013 l 952 0 m 762 124 l 476 867 l 187 124 l 762 124 "
		},
		"}": {
			x_min: 0,
			x_max: 481,
			ha: 578,
			o: "m 481 314 q 318 262 364 314 q 282 136 282 222 q 284 65 282 97 q 293 -58 293 -48 q 241 -217 293 -166 q 0 -286 174 -286 l 0 -182 q 143 -130 105 -182 q 171 -2 171 -93 q 168 81 171 22 q 165 144 165 140 q 188 275 165 229 q 306 365 220 339 q 191 455 224 391 q 165 588 165 505 q 168 681 165 624 q 171 742 171 737 q 141 865 171 827 q 0 915 102 915 l 0 1015 q 243 942 176 1015 q 293 773 293 888 q 287 675 293 741 q 282 590 282 608 q 318 466 282 505 q 481 417 364 417 l 481 314 "
		},
		"‰": {
			x_min: -3,
			x_max: 1672,
			ha: 1821,
			o: "m 846 0 q 664 76 732 0 q 603 244 603 145 q 662 412 603 344 q 846 489 729 489 q 1027 412 959 489 q 1089 244 1089 343 q 1029 76 1089 144 q 846 0 962 0 m 845 103 q 945 143 910 103 q 981 243 981 184 q 947 340 981 301 q 845 385 910 385 q 745 342 782 385 q 709 243 709 300 q 742 147 709 186 q 845 103 781 103 m 888 986 l 284 -25 l 199 -25 l 803 986 l 888 986 m 241 468 q 58 545 126 468 q -3 715 -3 615 q 56 881 -3 813 q 238 958 124 958 q 421 881 353 958 q 483 712 483 813 q 423 544 483 612 q 241 468 356 468 m 241 855 q 137 811 175 855 q 100 710 100 768 q 136 612 100 653 q 240 572 172 572 q 344 614 306 572 q 382 713 382 656 q 347 810 382 771 q 241 855 308 855 m 1428 0 q 1246 76 1314 0 q 1185 244 1185 145 q 1244 412 1185 344 q 1428 489 1311 489 q 1610 412 1542 489 q 1672 244 1672 343 q 1612 76 1672 144 q 1428 0 1545 0 m 1427 103 q 1528 143 1492 103 q 1564 243 1564 184 q 1530 340 1564 301 q 1427 385 1492 385 q 1327 342 1364 385 q 1291 243 1291 300 q 1324 147 1291 186 q 1427 103 1363 103 "
		},
		a: {
			x_min: 0,
			x_max: 698.609375,
			ha: 794,
			o: "m 698 0 q 661 -12 679 -7 q 615 -17 643 -17 q 536 12 564 -17 q 500 96 508 41 q 384 6 456 37 q 236 -25 312 -25 q 65 31 130 -25 q 0 194 0 88 q 118 390 0 334 q 328 435 180 420 q 488 483 476 451 q 495 523 495 504 q 442 619 495 584 q 325 654 389 654 q 209 617 257 654 q 152 513 161 580 l 33 513 q 123 705 33 633 q 332 772 207 772 q 528 712 448 772 q 617 531 617 645 l 617 163 q 624 108 617 126 q 664 90 632 90 l 698 94 l 698 0 m 491 262 l 491 372 q 272 329 350 347 q 128 201 128 294 q 166 113 128 144 q 264 83 205 83 q 414 130 346 83 q 491 262 491 183 "
		},
		"—": {
			x_min: 0,
			x_max: 941.671875,
			ha: 1039,
			o: "m 941 334 l 0 334 l 0 410 l 941 410 l 941 334 "
		},
		"=": {
			x_min: 8.71875,
			x_max: 780.953125,
			ha: 792,
			o: "m 780 510 l 8 510 l 8 606 l 780 606 l 780 510 m 780 235 l 8 235 l 8 332 l 780 332 l 780 235 "
		},
		N: {
			x_min: 0,
			x_max: 801,
			ha: 914,
			o: "m 801 0 l 651 0 l 131 823 l 131 0 l 0 0 l 0 1013 l 151 1013 l 670 193 l 670 1013 l 801 1013 l 801 0 "
		},
		ρ: {
			x_min: 0,
			x_max: 712,
			ha: 797,
			o: "m 712 369 q 620 94 712 207 q 362 -26 521 -26 q 230 2 292 -26 q 119 83 167 30 l 119 -278 l 0 -278 l 0 362 q 91 643 0 531 q 355 764 190 764 q 617 647 517 764 q 712 369 712 536 m 583 366 q 530 559 583 480 q 359 651 469 651 q 190 562 252 651 q 135 370 135 483 q 189 176 135 257 q 359 85 250 85 q 528 175 466 85 q 583 366 583 254 "
		},
		"¯": {
			x_min: 0,
			x_max: 941.671875,
			ha: 938,
			o: "m 941 1033 l 0 1033 l 0 1109 l 941 1109 l 941 1033 "
		},
		Z: {
			x_min: 0,
			x_max: 779,
			ha: 849,
			o: "m 779 0 l 0 0 l 0 113 l 621 896 l 40 896 l 40 1013 l 779 1013 l 778 887 l 171 124 l 779 124 l 779 0 "
		},
		u: {
			x_min: 0,
			x_max: 617,
			ha: 729,
			o: "m 617 0 l 499 0 l 499 110 q 391 10 460 45 q 246 -25 322 -25 q 61 58 127 -25 q 0 258 0 136 l 0 738 l 125 738 l 125 284 q 156 148 125 202 q 273 82 197 82 q 433 165 369 82 q 493 340 493 243 l 493 738 l 617 738 l 617 0 "
		},
		k: {
			x_min: 0,
			x_max: 612.484375,
			ha: 697,
			o: "m 612 738 l 338 465 l 608 0 l 469 0 l 251 382 l 121 251 l 121 0 l 0 0 l 0 1013 l 121 1013 l 121 402 l 456 738 l 612 738 "
		},
		Η: {
			x_min: 0,
			x_max: 803,
			ha: 917,
			o: "m 803 0 l 667 0 l 667 475 l 140 475 l 140 0 l 0 0 l 0 1013 l 140 1013 l 140 599 l 667 599 l 667 1013 l 803 1013 l 803 0 "
		},
		Α: {
			x_min: 0,
			x_max: 906.953125,
			ha: 985,
			o: "m 906 0 l 756 0 l 650 303 l 251 303 l 143 0 l 0 0 l 376 1013 l 529 1013 l 906 0 m 609 421 l 452 866 l 293 421 l 609 421 "
		},
		s: {
			x_min: 0,
			x_max: 604,
			ha: 697,
			o: "m 604 217 q 501 36 604 104 q 292 -23 411 -23 q 86 43 166 -23 q 0 238 0 114 l 121 237 q 175 122 121 164 q 300 85 223 85 q 415 112 363 85 q 479 207 479 147 q 361 309 479 276 q 140 372 141 370 q 21 544 21 426 q 111 708 21 647 q 298 761 190 761 q 492 705 413 761 q 583 531 583 643 l 462 531 q 412 625 462 594 q 298 657 363 657 q 199 636 242 657 q 143 558 143 608 q 262 454 143 486 q 484 394 479 397 q 604 217 604 341 "
		},
		B: {
			x_min: 0,
			x_max: 778,
			ha: 876,
			o: "m 580 546 q 724 469 670 535 q 778 311 778 403 q 673 83 778 171 q 432 0 575 0 l 0 0 l 0 1013 l 411 1013 q 629 957 541 1013 q 732 768 732 892 q 691 633 732 693 q 580 546 650 572 m 393 899 l 139 899 l 139 588 l 379 588 q 521 624 462 588 q 592 744 592 667 q 531 859 592 819 q 393 899 471 899 m 419 124 q 566 169 504 124 q 635 303 635 219 q 559 436 635 389 q 402 477 494 477 l 139 477 l 139 124 l 419 124 "
		},
		"…": {
			x_min: 0,
			x_max: 614,
			ha: 708,
			o: "m 142 0 l 0 0 l 0 151 l 142 151 l 142 0 m 378 0 l 236 0 l 236 151 l 378 151 l 378 0 m 614 0 l 472 0 l 472 151 l 614 151 l 614 0 "
		},
		"?": {
			x_min: 0,
			x_max: 607,
			ha: 704,
			o: "m 607 777 q 543 599 607 674 q 422 474 482 537 q 357 272 357 391 l 236 272 q 297 487 236 395 q 411 619 298 490 q 474 762 474 691 q 422 885 474 838 q 301 933 371 933 q 179 880 228 933 q 124 706 124 819 l 0 706 q 94 963 0 872 q 302 1044 177 1044 q 511 973 423 1044 q 607 777 607 895 m 370 0 l 230 0 l 230 151 l 370 151 l 370 0 "
		},
		H: {
			x_min: 0,
			x_max: 803,
			ha: 915,
			o: "m 803 0 l 667 0 l 667 475 l 140 475 l 140 0 l 0 0 l 0 1013 l 140 1013 l 140 599 l 667 599 l 667 1013 l 803 1013 l 803 0 "
		},
		ν: {
			x_min: 0,
			x_max: 675,
			ha: 761,
			o: "m 675 738 l 404 0 l 272 0 l 0 738 l 133 738 l 340 147 l 541 738 l 675 738 "
		},
		c: {
			x_min: 1,
			x_max: 701.390625,
			ha: 775,
			o: "m 701 264 q 584 53 681 133 q 353 -26 487 -26 q 91 91 188 -26 q 1 370 1 201 q 92 645 1 537 q 353 761 190 761 q 572 688 479 761 q 690 493 666 615 l 556 493 q 487 606 545 562 q 356 650 428 650 q 186 563 246 650 q 134 372 134 487 q 188 179 134 258 q 359 88 250 88 q 492 136 437 88 q 566 264 548 185 l 701 264 "
		},
		"¶": {
			x_min: 0,
			x_max: 566.671875,
			ha: 678,
			o: "m 21 892 l 52 892 l 98 761 l 145 892 l 176 892 l 178 741 l 157 741 l 157 867 l 108 741 l 88 741 l 40 871 l 40 741 l 21 741 l 21 892 m 308 854 l 308 731 q 252 691 308 691 q 227 691 240 691 q 207 696 213 695 l 207 712 l 253 706 q 288 733 288 706 l 288 763 q 244 741 279 741 q 193 797 193 741 q 261 860 193 860 q 287 860 273 860 q 308 854 302 855 m 288 842 l 263 843 q 213 796 213 843 q 248 756 213 756 q 288 796 288 756 l 288 842 m 566 988 l 502 988 l 502 -1 l 439 -1 l 439 988 l 317 988 l 317 -1 l 252 -1 l 252 602 q 81 653 155 602 q 0 805 0 711 q 101 989 0 918 q 309 1053 194 1053 l 566 1053 l 566 988 "
		},
		β: {
			x_min: 0,
			x_max: 660,
			ha: 745,
			o: "m 471 550 q 610 450 561 522 q 660 280 660 378 q 578 64 660 151 q 367 -22 497 -22 q 239 5 299 -22 q 126 82 178 32 l 126 -278 l 0 -278 l 0 593 q 54 903 0 801 q 318 1042 127 1042 q 519 964 436 1042 q 603 771 603 887 q 567 644 603 701 q 471 550 532 586 m 337 79 q 476 138 418 79 q 535 279 535 198 q 427 437 535 386 q 226 477 344 477 l 226 583 q 398 620 329 583 q 486 762 486 668 q 435 884 486 833 q 312 935 384 935 q 169 861 219 935 q 126 698 126 797 l 126 362 q 170 169 126 242 q 337 79 224 79 "
		},
		Μ: {
			x_min: 0,
			x_max: 954,
			ha: 1068,
			o: "m 954 0 l 819 0 l 819 868 l 537 0 l 405 0 l 128 865 l 128 0 l 0 0 l 0 1013 l 199 1013 l 472 158 l 758 1013 l 954 1013 l 954 0 "
		},
		Ό: {
			x_min: .109375,
			x_max: 1120,
			ha: 1217,
			o: "m 1120 505 q 994 132 1120 282 q 642 -29 861 -29 q 290 130 422 -29 q 167 505 167 280 q 294 883 167 730 q 650 1046 430 1046 q 999 882 868 1046 q 1120 505 1120 730 m 977 504 q 896 784 977 669 q 644 915 804 915 q 391 785 484 915 q 307 504 307 669 q 391 224 307 339 q 644 95 486 95 q 894 224 803 95 q 977 504 977 339 m 277 1040 l 83 799 l 0 799 l 140 1040 l 277 1040 "
		},
		Ή: {
			x_min: 0,
			x_max: 1158,
			ha: 1275,
			o: "m 1158 0 l 1022 0 l 1022 475 l 496 475 l 496 0 l 356 0 l 356 1012 l 496 1012 l 496 599 l 1022 599 l 1022 1012 l 1158 1012 l 1158 0 m 277 1040 l 83 799 l 0 799 l 140 1040 l 277 1040 "
		},
		"•": {
			x_min: 0,
			x_max: 663.890625,
			ha: 775,
			o: "m 663 529 q 566 293 663 391 q 331 196 469 196 q 97 294 194 196 q 0 529 0 393 q 96 763 0 665 q 331 861 193 861 q 566 763 469 861 q 663 529 663 665 "
		},
		"¥": {
			x_min: .1875,
			x_max: 819.546875,
			ha: 886,
			o: "m 563 561 l 697 561 l 696 487 l 520 487 l 482 416 l 482 380 l 697 380 l 695 308 l 482 308 l 482 0 l 342 0 l 342 308 l 125 308 l 125 380 l 342 380 l 342 417 l 303 487 l 125 487 l 125 561 l 258 561 l 0 1013 l 140 1013 l 411 533 l 679 1013 l 819 1013 l 563 561 "
		},
		"(": {
			x_min: 0,
			x_max: 318.0625,
			ha: 415,
			o: "m 318 -290 l 230 -290 q 61 23 122 -142 q 0 365 0 190 q 62 712 0 540 q 230 1024 119 869 l 318 1024 q 175 705 219 853 q 125 360 125 542 q 176 22 125 187 q 318 -290 223 -127 "
		},
		U: {
			x_min: 0,
			x_max: 796,
			ha: 904,
			o: "m 796 393 q 681 93 796 212 q 386 -25 566 -25 q 101 95 208 -25 q 0 393 0 211 l 0 1013 l 138 1013 l 138 391 q 204 191 138 270 q 394 107 276 107 q 586 191 512 107 q 656 391 656 270 l 656 1013 l 796 1013 l 796 393 "
		},
		γ: {
			x_min: .5,
			x_max: 744.953125,
			ha: 822,
			o: "m 744 737 l 463 54 l 463 -278 l 338 -278 l 338 54 l 154 495 q 104 597 124 569 q 13 651 67 651 l 0 651 l 0 751 l 39 753 q 168 711 121 753 q 242 594 207 676 l 403 208 l 617 737 l 744 737 "
		},
		α: {
			x_min: 0,
			x_max: 765.5625,
			ha: 809,
			o: "m 765 -4 q 698 -14 726 -14 q 564 97 586 -14 q 466 7 525 40 q 337 -26 407 -26 q 88 98 186 -26 q 0 369 0 212 q 88 637 0 525 q 337 760 184 760 q 465 728 407 760 q 563 637 524 696 l 563 739 l 685 739 l 685 222 q 693 141 685 168 q 748 94 708 94 q 765 96 760 94 l 765 -4 m 584 371 q 531 562 584 485 q 360 653 470 653 q 192 566 254 653 q 135 379 135 489 q 186 181 135 261 q 358 84 247 84 q 528 176 465 84 q 584 371 584 260 "
		},
		F: {
			x_min: 0,
			x_max: 683.328125,
			ha: 717,
			o: "m 683 888 l 140 888 l 140 583 l 613 583 l 613 458 l 140 458 l 140 0 l 0 0 l 0 1013 l 683 1013 l 683 888 "
		},
		"­": {
			x_min: 0,
			x_max: 705.5625,
			ha: 803,
			o: "m 705 334 l 0 334 l 0 410 l 705 410 l 705 334 "
		},
		":": {
			x_min: 0,
			x_max: 142,
			ha: 239,
			o: "m 142 585 l 0 585 l 0 738 l 142 738 l 142 585 m 142 0 l 0 0 l 0 151 l 142 151 l 142 0 "
		},
		Χ: {
			x_min: 0,
			x_max: 854.171875,
			ha: 935,
			o: "m 854 0 l 683 0 l 423 409 l 166 0 l 0 0 l 347 519 l 18 1013 l 186 1013 l 427 637 l 675 1013 l 836 1013 l 504 521 l 854 0 "
		},
		"*": {
			x_min: 116,
			x_max: 674,
			ha: 792,
			o: "m 674 768 l 475 713 l 610 544 l 517 477 l 394 652 l 272 478 l 178 544 l 314 713 l 116 766 l 153 876 l 341 812 l 342 1013 l 446 1013 l 446 811 l 635 874 l 674 768 "
		},
		"†": {
			x_min: 0,
			x_max: 777,
			ha: 835,
			o: "m 458 804 l 777 804 l 777 683 l 458 683 l 458 0 l 319 0 l 319 681 l 0 683 l 0 804 l 319 804 l 319 1015 l 458 1013 l 458 804 "
		},
		"°": {
			x_min: 0,
			x_max: 347,
			ha: 444,
			o: "m 173 802 q 43 856 91 802 q 0 977 0 905 q 45 1101 0 1049 q 173 1153 90 1153 q 303 1098 255 1153 q 347 977 347 1049 q 303 856 347 905 q 173 802 256 802 m 173 884 q 238 910 214 884 q 262 973 262 937 q 239 1038 262 1012 q 173 1064 217 1064 q 108 1037 132 1064 q 85 973 85 1010 q 108 910 85 937 q 173 884 132 884 "
		},
		V: {
			x_min: 0,
			x_max: 862.71875,
			ha: 940,
			o: "m 862 1013 l 505 0 l 361 0 l 0 1013 l 143 1013 l 434 165 l 718 1012 l 862 1013 "
		},
		Ξ: {
			x_min: 0,
			x_max: 734.71875,
			ha: 763,
			o: "m 723 889 l 9 889 l 9 1013 l 723 1013 l 723 889 m 673 463 l 61 463 l 61 589 l 673 589 l 673 463 m 734 0 l 0 0 l 0 124 l 734 124 l 734 0 "
		},
		"\xA0": {
			x_min: 0,
			x_max: 0,
			ha: 853
		},
		Ϋ: {
			x_min: .328125,
			x_max: 819.515625,
			ha: 889,
			o: "m 588 1046 l 460 1046 l 460 1189 l 588 1189 l 588 1046 m 360 1046 l 232 1046 l 232 1189 l 360 1189 l 360 1046 m 819 1012 l 482 416 l 482 0 l 342 0 l 342 416 l 0 1012 l 140 1012 l 411 533 l 679 1012 l 819 1012 "
		},
		"”": {
			x_min: 0,
			x_max: 347,
			ha: 454,
			o: "m 139 851 q 102 737 139 784 q 0 669 65 690 l 0 734 q 59 787 42 741 q 72 873 72 821 l 0 873 l 0 1013 l 139 1013 l 139 851 m 347 851 q 310 737 347 784 q 208 669 273 690 l 208 734 q 267 787 250 741 q 280 873 280 821 l 208 873 l 208 1013 l 347 1013 l 347 851 "
		},
		"@": {
			x_min: 0,
			x_max: 1260,
			ha: 1357,
			o: "m 1098 -45 q 877 -160 1001 -117 q 633 -203 752 -203 q 155 -29 327 -203 q 0 360 0 127 q 176 802 0 616 q 687 1008 372 1008 q 1123 854 969 1008 q 1260 517 1260 718 q 1155 216 1260 341 q 868 82 1044 82 q 772 106 801 82 q 737 202 737 135 q 647 113 700 144 q 527 82 594 82 q 367 147 420 82 q 314 312 314 212 q 401 565 314 452 q 639 690 498 690 q 810 588 760 690 l 849 668 l 938 668 q 877 441 900 532 q 833 226 833 268 q 853 182 833 198 q 902 167 873 167 q 1088 272 1012 167 q 1159 512 1159 372 q 1051 793 1159 681 q 687 925 925 925 q 248 747 415 925 q 97 361 97 586 q 226 26 97 159 q 627 -122 370 -122 q 856 -87 737 -122 q 1061 8 976 -53 l 1098 -45 m 786 488 q 738 580 777 545 q 643 615 700 615 q 483 517 548 615 q 425 322 425 430 q 457 203 425 250 q 552 156 490 156 q 722 273 665 156 q 786 488 738 309 "
		},
		Ί: {
			x_min: 0,
			x_max: 499,
			ha: 613,
			o: "m 277 1040 l 83 799 l 0 799 l 140 1040 l 277 1040 m 499 0 l 360 0 l 360 1012 l 499 1012 l 499 0 "
		},
		i: {
			x_min: 14,
			x_max: 136,
			ha: 275,
			o: "m 136 873 l 14 873 l 14 1013 l 136 1013 l 136 873 m 136 0 l 14 0 l 14 737 l 136 737 l 136 0 "
		},
		Β: {
			x_min: 0,
			x_max: 778,
			ha: 877,
			o: "m 580 545 q 724 468 671 534 q 778 310 778 402 q 673 83 778 170 q 432 0 575 0 l 0 0 l 0 1013 l 411 1013 q 629 957 541 1013 q 732 768 732 891 q 691 632 732 692 q 580 545 650 571 m 393 899 l 139 899 l 139 587 l 379 587 q 521 623 462 587 q 592 744 592 666 q 531 859 592 819 q 393 899 471 899 m 419 124 q 566 169 504 124 q 635 302 635 219 q 559 435 635 388 q 402 476 494 476 l 139 476 l 139 124 l 419 124 "
		},
		υ: {
			x_min: 0,
			x_max: 617,
			ha: 725,
			o: "m 617 352 q 540 94 617 199 q 308 -24 455 -24 q 76 94 161 -24 q 0 352 0 199 l 0 739 l 126 739 l 126 355 q 169 185 126 257 q 312 98 220 98 q 451 185 402 98 q 492 355 492 257 l 492 739 l 617 739 l 617 352 "
		},
		"]": {
			x_min: 0,
			x_max: 275,
			ha: 372,
			o: "m 275 -281 l 0 -281 l 0 -187 l 151 -187 l 151 920 l 0 920 l 0 1013 l 275 1013 l 275 -281 "
		},
		m: {
			x_min: 0,
			x_max: 1019,
			ha: 1128,
			o: "m 1019 0 l 897 0 l 897 454 q 860 591 897 536 q 739 660 816 660 q 613 586 659 660 q 573 436 573 522 l 573 0 l 447 0 l 447 455 q 412 591 447 535 q 294 657 372 657 q 165 586 213 657 q 122 437 122 521 l 122 0 l 0 0 l 0 738 l 117 738 l 117 640 q 202 730 150 697 q 316 763 254 763 q 437 730 381 763 q 525 642 494 697 q 621 731 559 700 q 753 763 682 763 q 943 694 867 763 q 1019 512 1019 625 l 1019 0 "
		},
		χ: {
			x_min: 8.328125,
			x_max: 780.5625,
			ha: 815,
			o: "m 780 -278 q 715 -294 747 -294 q 616 -257 663 -294 q 548 -175 576 -227 l 379 133 l 143 -277 l 9 -277 l 313 254 l 163 522 q 127 586 131 580 q 36 640 91 640 q 8 637 27 640 l 8 752 l 52 757 q 162 719 113 757 q 236 627 200 690 l 383 372 l 594 737 l 726 737 l 448 250 l 625 -69 q 670 -153 647 -110 q 743 -188 695 -188 q 780 -184 759 -188 l 780 -278 "
		},
		ί: {
			x_min: 42,
			x_max: 326.71875,
			ha: 361,
			o: "m 284 3 q 233 -10 258 -5 q 182 -15 207 -15 q 85 26 119 -15 q 42 200 42 79 l 42 737 l 167 737 l 168 215 q 172 141 168 157 q 226 101 183 101 q 248 102 239 101 q 284 112 257 104 l 284 3 m 326 1040 l 137 819 l 54 819 l 189 1040 l 326 1040 "
		},
		Ζ: {
			x_min: 0,
			x_max: 779.171875,
			ha: 850,
			o: "m 779 0 l 0 0 l 0 113 l 620 896 l 40 896 l 40 1013 l 779 1013 l 779 887 l 170 124 l 779 124 l 779 0 "
		},
		R: {
			x_min: 0,
			x_max: 781.953125,
			ha: 907,
			o: "m 781 0 l 623 0 q 587 242 590 52 q 407 433 585 433 l 138 433 l 138 0 l 0 0 l 0 1013 l 396 1013 q 636 946 539 1013 q 749 731 749 868 q 711 597 749 659 q 608 502 674 534 q 718 370 696 474 q 729 207 722 352 q 781 26 736 62 l 781 0 m 373 551 q 533 594 465 551 q 614 731 614 645 q 532 859 614 815 q 373 896 465 896 l 138 896 l 138 551 l 373 551 "
		},
		o: {
			x_min: 0,
			x_max: 713,
			ha: 821,
			o: "m 357 -25 q 94 91 194 -25 q 0 368 0 202 q 93 642 0 533 q 357 761 193 761 q 618 644 518 761 q 713 368 713 533 q 619 91 713 201 q 357 -25 521 -25 m 357 85 q 528 175 465 85 q 584 369 584 255 q 529 562 584 484 q 357 651 467 651 q 189 560 250 651 q 135 369 135 481 q 187 177 135 257 q 357 85 250 85 "
		},
		K: {
			x_min: 0,
			x_max: 819.46875,
			ha: 906,
			o: "m 819 0 l 649 0 l 294 509 l 139 355 l 139 0 l 0 0 l 0 1013 l 139 1013 l 139 526 l 626 1013 l 809 1013 l 395 600 l 819 0 "
		},
		",": {
			x_min: 0,
			x_max: 142,
			ha: 239,
			o: "m 142 -12 q 105 -132 142 -82 q 0 -205 68 -182 l 0 -138 q 57 -82 40 -124 q 70 0 70 -51 l 0 0 l 0 151 l 142 151 l 142 -12 "
		},
		d: {
			x_min: 0,
			x_max: 683,
			ha: 796,
			o: "m 683 0 l 564 0 l 564 93 q 456 6 516 38 q 327 -25 395 -25 q 87 100 181 -25 q 0 365 0 215 q 90 639 0 525 q 343 763 187 763 q 564 647 486 763 l 564 1013 l 683 1013 l 683 0 m 582 373 q 529 562 582 484 q 361 653 468 653 q 190 561 253 653 q 135 365 135 479 q 189 175 135 254 q 358 85 251 85 q 529 178 468 85 q 582 373 582 258 "
		},
		"¨": {
			x_min: -109,
			x_max: 247,
			ha: 232,
			o: "m 247 1046 l 119 1046 l 119 1189 l 247 1189 l 247 1046 m 19 1046 l -109 1046 l -109 1189 l 19 1189 l 19 1046 "
		},
		E: {
			x_min: 0,
			x_max: 736.109375,
			ha: 789,
			o: "m 736 0 l 0 0 l 0 1013 l 725 1013 l 725 889 l 139 889 l 139 585 l 677 585 l 677 467 l 139 467 l 139 125 l 736 125 l 736 0 "
		},
		Y: {
			x_min: 0,
			x_max: 820,
			ha: 886,
			o: "m 820 1013 l 482 416 l 482 0 l 342 0 l 342 416 l 0 1013 l 140 1013 l 411 534 l 679 1012 l 820 1013 "
		},
		"\"": {
			x_min: 0,
			x_max: 299,
			ha: 396,
			o: "m 299 606 l 203 606 l 203 988 l 299 988 l 299 606 m 96 606 l 0 606 l 0 988 l 96 988 l 96 606 "
		},
		"‹": {
			x_min: 17.984375,
			x_max: 773.609375,
			ha: 792,
			o: "m 773 40 l 18 376 l 17 465 l 773 799 l 773 692 l 159 420 l 773 149 l 773 40 "
		},
		"„": {
			x_min: 0,
			x_max: 364,
			ha: 467,
			o: "m 141 -12 q 104 -132 141 -82 q 0 -205 67 -182 l 0 -138 q 56 -82 40 -124 q 69 0 69 -51 l 0 0 l 0 151 l 141 151 l 141 -12 m 364 -12 q 327 -132 364 -82 q 222 -205 290 -182 l 222 -138 q 279 -82 262 -124 q 292 0 292 -51 l 222 0 l 222 151 l 364 151 l 364 -12 "
		},
		δ: {
			x_min: 1,
			x_max: 710,
			ha: 810,
			o: "m 710 360 q 616 87 710 196 q 356 -28 518 -28 q 99 82 197 -28 q 1 356 1 192 q 100 606 1 509 q 355 703 199 703 q 180 829 288 754 q 70 903 124 866 l 70 1012 l 643 1012 l 643 901 l 258 901 q 462 763 422 794 q 636 592 577 677 q 710 360 710 485 m 584 365 q 552 501 584 447 q 451 602 521 555 q 372 611 411 611 q 197 541 258 611 q 136 355 136 472 q 190 171 136 245 q 358 85 252 85 q 528 173 465 85 q 584 365 584 252 "
		},
		έ: {
			x_min: 0,
			x_max: 634.71875,
			ha: 714,
			o: "m 634 234 q 527 38 634 110 q 300 -25 433 -25 q 98 29 183 -25 q 0 204 0 93 q 37 313 0 265 q 128 390 67 352 q 56 459 82 419 q 26 555 26 505 q 114 712 26 654 q 295 763 191 763 q 499 700 416 763 q 589 515 589 631 l 478 515 q 419 618 464 580 q 307 657 374 657 q 207 630 253 657 q 151 547 151 598 q 238 445 151 469 q 389 434 280 434 l 389 331 l 349 331 q 206 315 255 331 q 125 210 125 287 q 183 107 125 145 q 302 76 233 76 q 436 117 379 76 q 509 234 493 159 l 634 234 m 520 1040 l 331 819 l 248 819 l 383 1040 l 520 1040 "
		},
		ω: {
			x_min: 0,
			x_max: 922,
			ha: 1031,
			o: "m 922 339 q 856 97 922 203 q 650 -26 780 -26 q 538 9 587 -26 q 461 103 489 44 q 387 12 436 46 q 277 -22 339 -22 q 69 97 147 -22 q 0 339 0 203 q 45 551 0 444 q 161 738 84 643 l 302 738 q 175 553 219 647 q 124 336 124 446 q 155 179 124 249 q 275 88 197 88 q 375 163 341 88 q 400 294 400 219 l 400 572 l 524 572 l 524 294 q 561 135 524 192 q 643 88 591 88 q 762 182 719 88 q 797 342 797 257 q 745 556 797 450 q 619 738 705 638 l 760 738 q 874 551 835 640 q 922 339 922 444 "
		},
		"´": {
			x_min: 0,
			x_max: 96,
			ha: 251,
			o: "m 96 606 l 0 606 l 0 988 l 96 988 l 96 606 "
		},
		"±": {
			x_min: 11,
			x_max: 781,
			ha: 792,
			o: "m 781 490 l 446 490 l 446 255 l 349 255 l 349 490 l 11 490 l 11 586 l 349 586 l 349 819 l 446 819 l 446 586 l 781 586 l 781 490 m 781 21 l 11 21 l 11 115 l 781 115 l 781 21 "
		},
		"|": {
			x_min: 343,
			x_max: 449,
			ha: 792,
			o: "m 449 462 l 343 462 l 343 986 l 449 986 l 449 462 m 449 -242 l 343 -242 l 343 280 l 449 280 l 449 -242 "
		},
		ϋ: {
			x_min: 0,
			x_max: 617,
			ha: 725,
			o: "m 482 800 l 372 800 l 372 925 l 482 925 l 482 800 m 239 800 l 129 800 l 129 925 l 239 925 l 239 800 m 617 352 q 540 93 617 199 q 308 -24 455 -24 q 76 93 161 -24 q 0 352 0 199 l 0 738 l 126 738 l 126 354 q 169 185 126 257 q 312 98 220 98 q 451 185 402 98 q 492 354 492 257 l 492 738 l 617 738 l 617 352 "
		},
		"§": {
			x_min: 0,
			x_max: 593,
			ha: 690,
			o: "m 593 425 q 554 312 593 369 q 467 233 516 254 q 537 83 537 172 q 459 -74 537 -12 q 288 -133 387 -133 q 115 -69 184 -133 q 47 96 47 -6 l 166 96 q 199 7 166 40 q 288 -26 232 -26 q 371 -5 332 -26 q 420 60 420 21 q 311 201 420 139 q 108 309 210 255 q 0 490 0 383 q 33 602 0 551 q 124 687 66 654 q 75 743 93 712 q 58 812 58 773 q 133 984 58 920 q 300 1043 201 1043 q 458 987 394 1043 q 529 814 529 925 l 411 814 q 370 908 404 877 q 289 939 336 939 q 213 911 246 939 q 180 841 180 883 q 286 720 180 779 q 484 612 480 615 q 593 425 593 534 m 467 409 q 355 544 467 473 q 196 630 228 612 q 146 587 162 609 q 124 525 124 558 q 239 387 124 462 q 398 298 369 315 q 448 345 429 316 q 467 409 467 375 "
		},
		b: {
			x_min: 0,
			x_max: 685,
			ha: 783,
			o: "m 685 372 q 597 99 685 213 q 347 -25 501 -25 q 219 5 277 -25 q 121 93 161 36 l 121 0 l 0 0 l 0 1013 l 121 1013 l 121 634 q 214 723 157 692 q 341 754 272 754 q 591 637 493 754 q 685 372 685 526 m 554 356 q 499 550 554 470 q 328 644 437 644 q 162 556 223 644 q 108 369 108 478 q 160 176 108 256 q 330 83 221 83 q 498 169 435 83 q 554 356 554 245 "
		},
		q: {
			x_min: 0,
			x_max: 683,
			ha: 876,
			o: "m 683 -278 l 564 -278 l 564 97 q 474 8 533 39 q 345 -23 415 -23 q 91 93 188 -23 q 0 364 0 203 q 87 635 0 522 q 337 760 184 760 q 466 727 408 760 q 564 637 523 695 l 564 737 l 683 737 l 683 -278 m 582 375 q 527 564 582 488 q 358 652 466 652 q 190 565 253 652 q 135 377 135 488 q 189 179 135 261 q 361 84 251 84 q 530 179 469 84 q 582 375 582 260 "
		},
		Ω: {
			x_min: -.171875,
			x_max: 969.5625,
			ha: 1068,
			o: "m 969 0 l 555 0 l 555 123 q 744 308 675 194 q 814 558 814 423 q 726 812 814 709 q 484 922 633 922 q 244 820 334 922 q 154 567 154 719 q 223 316 154 433 q 412 123 292 199 l 412 0 l 0 0 l 0 124 l 217 124 q 68 327 122 210 q 15 572 15 444 q 144 911 15 781 q 484 1041 274 1041 q 822 909 691 1041 q 953 569 953 777 q 899 326 953 443 q 750 124 846 210 l 969 124 l 969 0 "
		},
		ύ: {
			x_min: 0,
			x_max: 617,
			ha: 725,
			o: "m 617 352 q 540 93 617 199 q 308 -24 455 -24 q 76 93 161 -24 q 0 352 0 199 l 0 738 l 126 738 l 126 354 q 169 185 126 257 q 312 98 220 98 q 451 185 402 98 q 492 354 492 257 l 492 738 l 617 738 l 617 352 m 535 1040 l 346 819 l 262 819 l 397 1040 l 535 1040 "
		},
		z: {
			x_min: -.015625,
			x_max: 613.890625,
			ha: 697,
			o: "m 613 0 l 0 0 l 0 100 l 433 630 l 20 630 l 20 738 l 594 738 l 593 636 l 163 110 l 613 110 l 613 0 "
		},
		"™": {
			x_min: 0,
			x_max: 894,
			ha: 1e3,
			o: "m 389 951 l 229 951 l 229 503 l 160 503 l 160 951 l 0 951 l 0 1011 l 389 1011 l 389 951 m 894 503 l 827 503 l 827 939 l 685 503 l 620 503 l 481 937 l 481 503 l 417 503 l 417 1011 l 517 1011 l 653 580 l 796 1010 l 894 1011 l 894 503 "
		},
		ή: {
			x_min: .78125,
			x_max: 697,
			ha: 810,
			o: "m 697 -278 l 572 -278 l 572 454 q 540 587 572 536 q 425 650 501 650 q 271 579 337 650 q 206 420 206 509 l 206 0 l 81 0 l 81 489 q 73 588 81 562 q 0 644 56 644 l 0 741 q 68 755 38 755 q 158 721 124 755 q 200 630 193 687 q 297 726 234 692 q 434 761 359 761 q 620 692 544 761 q 697 516 697 624 l 697 -278 m 479 1040 l 290 819 l 207 819 l 341 1040 l 479 1040 "
		},
		Θ: {
			x_min: 0,
			x_max: 960,
			ha: 1056,
			o: "m 960 507 q 833 129 960 280 q 476 -32 698 -32 q 123 129 255 -32 q 0 507 0 280 q 123 883 0 732 q 476 1045 255 1045 q 832 883 696 1045 q 960 507 960 732 m 817 500 q 733 789 817 669 q 476 924 639 924 q 223 792 317 924 q 142 507 142 675 q 222 222 142 339 q 476 89 315 89 q 730 218 636 89 q 817 500 817 334 m 716 449 l 243 449 l 243 571 l 716 571 l 716 449 "
		},
		"®": {
			x_min: -3,
			x_max: 1008,
			ha: 1106,
			o: "m 503 532 q 614 562 566 532 q 672 658 672 598 q 614 747 672 716 q 503 772 569 772 l 338 772 l 338 532 l 503 532 m 502 -7 q 123 151 263 -7 q -3 501 -3 294 q 123 851 -3 706 q 502 1011 263 1011 q 881 851 739 1011 q 1008 501 1008 708 q 883 151 1008 292 q 502 -7 744 -7 m 502 60 q 830 197 709 60 q 940 501 940 322 q 831 805 940 681 q 502 944 709 944 q 174 805 296 944 q 65 501 65 680 q 173 197 65 320 q 502 60 294 60 m 788 146 l 678 146 q 653 316 655 183 q 527 449 652 449 l 338 449 l 338 146 l 241 146 l 241 854 l 518 854 q 688 808 621 854 q 766 658 766 755 q 739 563 766 607 q 668 497 713 519 q 751 331 747 472 q 788 164 756 190 l 788 146 "
		},
		"~": {
			x_min: 0,
			x_max: 833,
			ha: 931,
			o: "m 833 958 q 778 753 833 831 q 594 665 716 665 q 402 761 502 665 q 240 857 302 857 q 131 795 166 857 q 104 665 104 745 l 0 665 q 54 867 0 789 q 237 958 116 958 q 429 861 331 958 q 594 765 527 765 q 704 827 670 765 q 729 958 729 874 l 833 958 "
		},
		Ε: {
			x_min: 0,
			x_max: 736.21875,
			ha: 778,
			o: "m 736 0 l 0 0 l 0 1013 l 725 1013 l 725 889 l 139 889 l 139 585 l 677 585 l 677 467 l 139 467 l 139 125 l 736 125 l 736 0 "
		},
		"³": {
			x_min: 0,
			x_max: 450,
			ha: 547,
			o: "m 450 552 q 379 413 450 464 q 220 366 313 366 q 69 414 130 366 q 0 567 0 470 l 85 567 q 126 470 85 504 q 225 437 168 437 q 320 467 280 437 q 360 552 360 498 q 318 632 360 608 q 213 657 276 657 q 195 657 203 657 q 176 657 181 657 l 176 722 q 279 733 249 722 q 334 815 334 752 q 300 881 334 856 q 220 907 267 907 q 133 875 169 907 q 97 781 97 844 l 15 781 q 78 926 15 875 q 220 972 135 972 q 364 930 303 972 q 426 817 426 888 q 344 697 426 733 q 421 642 392 681 q 450 552 450 603 "
		},
		"[": {
			x_min: 0,
			x_max: 273.609375,
			ha: 371,
			o: "m 273 -281 l 0 -281 l 0 1013 l 273 1013 l 273 920 l 124 920 l 124 -187 l 273 -187 l 273 -281 "
		},
		L: {
			x_min: 0,
			x_max: 645.828125,
			ha: 696,
			o: "m 645 0 l 0 0 l 0 1013 l 140 1013 l 140 126 l 645 126 l 645 0 "
		},
		σ: {
			x_min: 0,
			x_max: 803.390625,
			ha: 894,
			o: "m 803 628 l 633 628 q 713 368 713 512 q 618 93 713 204 q 357 -25 518 -25 q 94 91 194 -25 q 0 368 0 201 q 94 644 0 533 q 356 761 194 761 q 481 750 398 761 q 608 739 564 739 l 803 739 l 803 628 m 360 85 q 529 180 467 85 q 584 374 584 262 q 527 566 584 490 q 352 651 463 651 q 187 559 247 651 q 135 368 135 478 q 189 175 135 254 q 360 85 251 85 "
		},
		ζ: {
			x_min: 0,
			x_max: 573,
			ha: 642,
			o: "m 573 -40 q 553 -162 573 -97 q 510 -278 543 -193 l 400 -278 q 441 -187 428 -219 q 462 -90 462 -132 q 378 -14 462 -14 q 108 45 197 -14 q 0 290 0 117 q 108 631 0 462 q 353 901 194 767 l 55 901 l 55 1012 l 561 1012 l 561 924 q 261 669 382 831 q 128 301 128 489 q 243 117 128 149 q 458 98 350 108 q 573 -40 573 80 "
		},
		θ: {
			x_min: 0,
			x_max: 674,
			ha: 778,
			o: "m 674 496 q 601 160 674 304 q 336 -26 508 -26 q 73 153 165 -26 q 0 485 0 296 q 72 840 0 683 q 343 1045 166 1045 q 605 844 516 1045 q 674 496 674 692 m 546 579 q 498 798 546 691 q 336 935 437 935 q 178 798 237 935 q 126 579 137 701 l 546 579 m 546 475 l 126 475 q 170 233 126 348 q 338 80 230 80 q 504 233 447 80 q 546 475 546 346 "
		},
		Ο: {
			x_min: 0,
			x_max: 958,
			ha: 1054,
			o: "m 485 1042 q 834 883 703 1042 q 958 511 958 735 q 834 136 958 287 q 481 -26 701 -26 q 126 130 261 -26 q 0 504 0 279 q 127 880 0 729 q 485 1042 263 1042 m 480 98 q 731 225 638 98 q 815 504 815 340 q 733 783 815 670 q 480 913 640 913 q 226 785 321 913 q 142 504 142 671 q 226 224 142 339 q 480 98 319 98 "
		},
		Γ: {
			x_min: 0,
			x_max: 705.28125,
			ha: 749,
			o: "m 705 886 l 140 886 l 140 0 l 0 0 l 0 1012 l 705 1012 l 705 886 "
		},
		" ": {
			x_min: 0,
			x_max: 0,
			ha: 375
		},
		"%": {
			x_min: -3,
			x_max: 1089,
			ha: 1186,
			o: "m 845 0 q 663 76 731 0 q 602 244 602 145 q 661 412 602 344 q 845 489 728 489 q 1027 412 959 489 q 1089 244 1089 343 q 1029 76 1089 144 q 845 0 962 0 m 844 103 q 945 143 909 103 q 981 243 981 184 q 947 340 981 301 q 844 385 909 385 q 744 342 781 385 q 708 243 708 300 q 741 147 708 186 q 844 103 780 103 m 888 986 l 284 -25 l 199 -25 l 803 986 l 888 986 m 241 468 q 58 545 126 468 q -3 715 -3 615 q 56 881 -3 813 q 238 958 124 958 q 421 881 353 958 q 483 712 483 813 q 423 544 483 612 q 241 468 356 468 m 241 855 q 137 811 175 855 q 100 710 100 768 q 136 612 100 653 q 240 572 172 572 q 344 614 306 572 q 382 713 382 656 q 347 810 382 771 q 241 855 308 855 "
		},
		P: {
			x_min: 0,
			x_max: 726,
			ha: 806,
			o: "m 424 1013 q 640 931 555 1013 q 726 719 726 850 q 637 506 726 587 q 413 426 548 426 l 140 426 l 140 0 l 0 0 l 0 1013 l 424 1013 m 379 889 l 140 889 l 140 548 l 372 548 q 522 589 459 548 q 593 720 593 637 q 528 845 593 801 q 379 889 463 889 "
		},
		Έ: {
			x_min: 0,
			x_max: 1078.21875,
			ha: 1118,
			o: "m 1078 0 l 342 0 l 342 1013 l 1067 1013 l 1067 889 l 481 889 l 481 585 l 1019 585 l 1019 467 l 481 467 l 481 125 l 1078 125 l 1078 0 m 277 1040 l 83 799 l 0 799 l 140 1040 l 277 1040 "
		},
		Ώ: {
			x_min: .125,
			x_max: 1136.546875,
			ha: 1235,
			o: "m 1136 0 l 722 0 l 722 123 q 911 309 842 194 q 981 558 981 423 q 893 813 981 710 q 651 923 800 923 q 411 821 501 923 q 321 568 321 720 q 390 316 321 433 q 579 123 459 200 l 579 0 l 166 0 l 166 124 l 384 124 q 235 327 289 210 q 182 572 182 444 q 311 912 182 782 q 651 1042 441 1042 q 989 910 858 1042 q 1120 569 1120 778 q 1066 326 1120 443 q 917 124 1013 210 l 1136 124 l 1136 0 m 277 1040 l 83 800 l 0 800 l 140 1041 l 277 1040 "
		},
		_: {
			x_min: 0,
			x_max: 705.5625,
			ha: 803,
			o: "m 705 -334 l 0 -334 l 0 -234 l 705 -234 l 705 -334 "
		},
		Ϊ: {
			x_min: -110,
			x_max: 246,
			ha: 275,
			o: "m 246 1046 l 118 1046 l 118 1189 l 246 1189 l 246 1046 m 18 1046 l -110 1046 l -110 1189 l 18 1189 l 18 1046 m 136 0 l 0 0 l 0 1012 l 136 1012 l 136 0 "
		},
		"+": {
			x_min: 23,
			x_max: 768,
			ha: 792,
			o: "m 768 372 l 444 372 l 444 0 l 347 0 l 347 372 l 23 372 l 23 468 l 347 468 l 347 840 l 444 840 l 444 468 l 768 468 l 768 372 "
		},
		"½": {
			x_min: 0,
			x_max: 1050,
			ha: 1149,
			o: "m 1050 0 l 625 0 q 712 178 625 108 q 878 277 722 187 q 967 385 967 328 q 932 456 967 429 q 850 484 897 484 q 759 450 798 484 q 721 352 721 416 l 640 352 q 706 502 640 448 q 851 551 766 551 q 987 509 931 551 q 1050 385 1050 462 q 976 251 1050 301 q 829 179 902 215 q 717 68 740 133 l 1050 68 l 1050 0 m 834 985 l 215 -28 l 130 -28 l 750 984 l 834 985 m 224 422 l 142 422 l 142 811 l 0 811 l 0 867 q 104 889 62 867 q 164 973 157 916 l 224 973 l 224 422 "
		},
		Ρ: {
			x_min: 0,
			x_max: 720,
			ha: 783,
			o: "m 424 1013 q 637 933 554 1013 q 720 723 720 853 q 633 508 720 591 q 413 426 546 426 l 140 426 l 140 0 l 0 0 l 0 1013 l 424 1013 m 378 889 l 140 889 l 140 548 l 371 548 q 521 589 458 548 q 592 720 592 637 q 527 845 592 801 q 378 889 463 889 "
		},
		"'": {
			x_min: 0,
			x_max: 139,
			ha: 236,
			o: "m 139 851 q 102 737 139 784 q 0 669 65 690 l 0 734 q 59 787 42 741 q 72 873 72 821 l 0 873 l 0 1013 l 139 1013 l 139 851 "
		},
		ª: {
			x_min: 0,
			x_max: 350,
			ha: 397,
			o: "m 350 625 q 307 616 328 616 q 266 631 281 616 q 247 673 251 645 q 190 628 225 644 q 116 613 156 613 q 32 641 64 613 q 0 722 0 669 q 72 826 0 800 q 247 866 159 846 l 247 887 q 220 934 247 916 q 162 953 194 953 q 104 934 129 953 q 76 882 80 915 l 16 882 q 60 976 16 941 q 166 1011 104 1011 q 266 979 224 1011 q 308 891 308 948 l 308 706 q 311 679 308 688 q 331 670 315 670 l 350 672 l 350 625 m 247 757 l 247 811 q 136 790 175 798 q 64 726 64 773 q 83 682 64 697 q 132 667 103 667 q 207 690 174 667 q 247 757 247 718 "
		},
		"΅": {
			x_min: 0,
			x_max: 450,
			ha: 553,
			o: "m 450 800 l 340 800 l 340 925 l 450 925 l 450 800 m 406 1040 l 212 800 l 129 800 l 269 1040 l 406 1040 m 110 800 l 0 800 l 0 925 l 110 925 l 110 800 "
		},
		T: {
			x_min: 0,
			x_max: 777,
			ha: 835,
			o: "m 777 894 l 458 894 l 458 0 l 319 0 l 319 894 l 0 894 l 0 1013 l 777 1013 l 777 894 "
		},
		Φ: {
			x_min: 0,
			x_max: 915,
			ha: 997,
			o: "m 527 0 l 389 0 l 389 122 q 110 231 220 122 q 0 509 0 340 q 110 785 0 677 q 389 893 220 893 l 389 1013 l 527 1013 l 527 893 q 804 786 693 893 q 915 509 915 679 q 805 231 915 341 q 527 122 696 122 l 527 0 m 527 226 q 712 310 641 226 q 779 507 779 389 q 712 705 779 627 q 527 787 641 787 l 527 226 m 389 226 l 389 787 q 205 698 275 775 q 136 505 136 620 q 206 308 136 391 q 389 226 276 226 "
		},
		"⁋": {
			x_min: 0,
			x_max: 0,
			ha: 694
		},
		j: {
			x_min: -77.78125,
			x_max: 167,
			ha: 349,
			o: "m 167 871 l 42 871 l 42 1013 l 167 1013 l 167 871 m 167 -80 q 121 -231 167 -184 q -26 -278 76 -278 l -77 -278 l -77 -164 l -41 -164 q 26 -143 11 -164 q 42 -65 42 -122 l 42 737 l 167 737 l 167 -80 "
		},
		Σ: {
			x_min: 0,
			x_max: 756.953125,
			ha: 819,
			o: "m 756 0 l 0 0 l 0 107 l 395 523 l 22 904 l 22 1013 l 745 1013 l 745 889 l 209 889 l 566 523 l 187 125 l 756 125 l 756 0 "
		},
		"›": {
			x_min: 18.0625,
			x_max: 774,
			ha: 792,
			o: "m 774 376 l 18 40 l 18 149 l 631 421 l 18 692 l 18 799 l 774 465 l 774 376 "
		},
		"<": {
			x_min: 17.984375,
			x_max: 773.609375,
			ha: 792,
			o: "m 773 40 l 18 376 l 17 465 l 773 799 l 773 692 l 159 420 l 773 149 l 773 40 "
		},
		"£": {
			x_min: 0,
			x_max: 704.484375,
			ha: 801,
			o: "m 704 41 q 623 -10 664 5 q 543 -26 583 -26 q 359 15 501 -26 q 243 36 288 36 q 158 23 197 36 q 73 -21 119 10 l 6 76 q 125 195 90 150 q 175 331 175 262 q 147 443 175 383 l 0 443 l 0 512 l 108 512 q 43 734 43 623 q 120 929 43 854 q 358 1010 204 1010 q 579 936 487 1010 q 678 729 678 857 l 678 684 l 552 684 q 504 838 552 780 q 362 896 457 896 q 216 852 263 896 q 176 747 176 815 q 199 627 176 697 q 248 512 217 574 l 468 512 l 468 443 l 279 443 q 297 356 297 398 q 230 194 297 279 q 153 107 211 170 q 227 133 190 125 q 293 142 264 142 q 410 119 339 142 q 516 96 482 96 q 579 105 550 96 q 648 142 608 115 l 704 41 "
		},
		t: {
			x_min: 0,
			x_max: 367,
			ha: 458,
			o: "m 367 0 q 312 -5 339 -2 q 262 -8 284 -8 q 145 28 183 -8 q 108 143 108 64 l 108 638 l 0 638 l 0 738 l 108 738 l 108 944 l 232 944 l 232 738 l 367 738 l 367 638 l 232 638 l 232 185 q 248 121 232 140 q 307 102 264 102 q 345 104 330 102 q 367 107 360 107 l 367 0 "
		},
		"¬": {
			x_min: 0,
			x_max: 706,
			ha: 803,
			o: "m 706 411 l 706 158 l 630 158 l 630 335 l 0 335 l 0 411 l 706 411 "
		},
		λ: {
			x_min: 0,
			x_max: 750,
			ha: 803,
			o: "m 750 -7 q 679 -15 716 -15 q 538 59 591 -15 q 466 214 512 97 l 336 551 l 126 0 l 0 0 l 270 705 q 223 837 247 770 q 116 899 190 899 q 90 898 100 899 l 90 1004 q 152 1011 125 1011 q 298 938 244 1011 q 373 783 326 901 l 605 192 q 649 115 629 136 q 716 95 669 95 l 736 95 q 750 97 745 97 l 750 -7 "
		},
		W: {
			x_min: 0,
			x_max: 1263.890625,
			ha: 1351,
			o: "m 1263 1013 l 995 0 l 859 0 l 627 837 l 405 0 l 265 0 l 0 1013 l 136 1013 l 342 202 l 556 1013 l 701 1013 l 921 207 l 1133 1012 l 1263 1013 "
		},
		">": {
			x_min: 18.0625,
			x_max: 774,
			ha: 792,
			o: "m 774 376 l 18 40 l 18 149 l 631 421 l 18 692 l 18 799 l 774 465 l 774 376 "
		},
		v: {
			x_min: 0,
			x_max: 675.15625,
			ha: 761,
			o: "m 675 738 l 404 0 l 272 0 l 0 738 l 133 737 l 340 147 l 541 737 l 675 738 "
		},
		τ: {
			x_min: .28125,
			x_max: 644.5,
			ha: 703,
			o: "m 644 628 l 382 628 l 382 179 q 388 120 382 137 q 436 91 401 91 q 474 94 447 91 q 504 97 501 97 l 504 0 q 454 -9 482 -5 q 401 -14 426 -14 q 278 67 308 -14 q 260 233 260 118 l 260 628 l 0 628 l 0 739 l 644 739 l 644 628 "
		},
		ξ: {
			x_min: 0,
			x_max: 624.9375,
			ha: 699,
			o: "m 624 -37 q 608 -153 624 -96 q 563 -278 593 -211 l 454 -278 q 491 -183 486 -200 q 511 -83 511 -126 q 484 -23 511 -44 q 370 1 452 1 q 323 0 354 1 q 283 -1 293 -1 q 84 76 169 -1 q 0 266 0 154 q 56 431 0 358 q 197 538 108 498 q 94 613 134 562 q 54 730 54 665 q 77 823 54 780 q 143 901 101 867 l 27 901 l 27 1012 l 576 1012 l 576 901 l 380 901 q 244 863 303 901 q 178 745 178 820 q 312 600 178 636 q 532 582 380 582 l 532 479 q 276 455 361 479 q 118 281 118 410 q 165 173 118 217 q 274 120 208 133 q 494 101 384 110 q 624 -37 624 76 "
		},
		"&": {
			x_min: -3,
			x_max: 894.25,
			ha: 992,
			o: "m 894 0 l 725 0 l 624 123 q 471 0 553 40 q 306 -41 390 -41 q 168 -7 231 -41 q 62 92 105 26 q 14 187 31 139 q -3 276 -3 235 q 55 433 -3 358 q 248 581 114 508 q 170 689 196 640 q 137 817 137 751 q 214 985 137 922 q 384 1041 284 1041 q 548 988 483 1041 q 622 824 622 928 q 563 666 622 739 q 431 556 516 608 l 621 326 q 649 407 639 361 q 663 493 653 426 l 781 493 q 703 229 781 352 l 894 0 m 504 818 q 468 908 504 877 q 384 940 433 940 q 293 907 331 940 q 255 818 255 875 q 289 714 255 767 q 363 628 313 678 q 477 729 446 682 q 504 818 504 771 m 556 209 l 314 499 q 179 395 223 449 q 135 283 135 341 q 146 222 135 253 q 183 158 158 192 q 333 80 241 80 q 556 209 448 80 "
		},
		Λ: {
			x_min: 0,
			x_max: 862.5,
			ha: 942,
			o: "m 862 0 l 719 0 l 426 847 l 143 0 l 0 0 l 356 1013 l 501 1013 l 862 0 "
		},
		I: {
			x_min: 41,
			x_max: 180,
			ha: 293,
			o: "m 180 0 l 41 0 l 41 1013 l 180 1013 l 180 0 "
		},
		G: {
			x_min: 0,
			x_max: 921,
			ha: 1011,
			o: "m 921 0 l 832 0 l 801 136 q 655 15 741 58 q 470 -28 568 -28 q 126 133 259 -28 q 0 499 0 284 q 125 881 0 731 q 486 1043 259 1043 q 763 957 647 1043 q 905 709 890 864 l 772 709 q 668 866 747 807 q 486 926 589 926 q 228 795 322 926 q 142 507 142 677 q 228 224 142 342 q 483 94 323 94 q 712 195 625 94 q 796 435 796 291 l 477 435 l 477 549 l 921 549 l 921 0 "
		},
		ΰ: {
			x_min: 0,
			x_max: 617,
			ha: 725,
			o: "m 524 800 l 414 800 l 414 925 l 524 925 l 524 800 m 183 800 l 73 800 l 73 925 l 183 925 l 183 800 m 617 352 q 540 93 617 199 q 308 -24 455 -24 q 76 93 161 -24 q 0 352 0 199 l 0 738 l 126 738 l 126 354 q 169 185 126 257 q 312 98 220 98 q 451 185 402 98 q 492 354 492 257 l 492 738 l 617 738 l 617 352 m 489 1040 l 300 819 l 216 819 l 351 1040 l 489 1040 "
		},
		"`": {
			x_min: 0,
			x_max: 138.890625,
			ha: 236,
			o: "m 138 699 l 0 699 l 0 861 q 36 974 0 929 q 138 1041 72 1020 l 138 977 q 82 931 95 969 q 69 839 69 893 l 138 839 l 138 699 "
		},
		"·": {
			x_min: 0,
			x_max: 142,
			ha: 239,
			o: "m 142 585 l 0 585 l 0 738 l 142 738 l 142 585 "
		},
		Υ: {
			x_min: .328125,
			x_max: 819.515625,
			ha: 889,
			o: "m 819 1013 l 482 416 l 482 0 l 342 0 l 342 416 l 0 1013 l 140 1013 l 411 533 l 679 1013 l 819 1013 "
		},
		r: {
			x_min: 0,
			x_max: 355.5625,
			ha: 432,
			o: "m 355 621 l 343 621 q 179 569 236 621 q 122 411 122 518 l 122 0 l 0 0 l 0 737 l 117 737 l 117 604 q 204 719 146 686 q 355 753 262 753 l 355 621 "
		},
		x: {
			x_min: 0,
			x_max: 675,
			ha: 764,
			o: "m 675 0 l 525 0 l 331 286 l 144 0 l 0 0 l 256 379 l 12 738 l 157 737 l 336 473 l 516 738 l 661 738 l 412 380 l 675 0 "
		},
		μ: {
			x_min: 0,
			x_max: 696.609375,
			ha: 747,
			o: "m 696 -4 q 628 -14 657 -14 q 498 97 513 -14 q 422 8 470 41 q 313 -24 374 -24 q 207 3 258 -24 q 120 80 157 31 l 120 -278 l 0 -278 l 0 738 l 124 738 l 124 343 q 165 172 124 246 q 308 82 216 82 q 451 177 402 82 q 492 358 492 254 l 492 738 l 616 738 l 616 214 q 623 136 616 160 q 673 92 636 92 q 696 95 684 92 l 696 -4 "
		},
		h: {
			x_min: 0,
			x_max: 615,
			ha: 724,
			o: "m 615 472 l 615 0 l 490 0 l 490 454 q 456 590 490 535 q 338 654 416 654 q 186 588 251 654 q 122 436 122 522 l 122 0 l 0 0 l 0 1013 l 122 1013 l 122 633 q 218 727 149 694 q 362 760 287 760 q 552 676 484 760 q 615 472 615 600 "
		},
		".": {
			x_min: 0,
			x_max: 142,
			ha: 239,
			o: "m 142 0 l 0 0 l 0 151 l 142 151 l 142 0 "
		},
		φ: {
			x_min: -2,
			x_max: 878,
			ha: 974,
			o: "m 496 -279 l 378 -279 l 378 -17 q 101 88 204 -17 q -2 367 -2 194 q 68 626 -2 510 q 283 758 151 758 l 283 646 q 167 537 209 626 q 133 373 133 462 q 192 177 133 254 q 378 93 259 93 l 378 758 q 445 764 426 763 q 476 765 464 765 q 765 659 653 765 q 878 377 878 553 q 771 96 878 209 q 496 -17 665 -17 l 496 -279 m 496 93 l 514 93 q 687 183 623 93 q 746 380 746 265 q 691 569 746 491 q 522 658 629 658 l 496 656 l 496 93 "
		},
		";": {
			x_min: 0,
			x_max: 142,
			ha: 239,
			o: "m 142 585 l 0 585 l 0 738 l 142 738 l 142 585 m 142 -12 q 105 -132 142 -82 q 0 -206 68 -182 l 0 -138 q 58 -82 43 -123 q 68 0 68 -56 l 0 0 l 0 151 l 142 151 l 142 -12 "
		},
		f: {
			x_min: 0,
			x_max: 378,
			ha: 472,
			o: "m 378 638 l 246 638 l 246 0 l 121 0 l 121 638 l 0 638 l 0 738 l 121 738 q 137 935 121 887 q 290 1028 171 1028 q 320 1027 305 1028 q 378 1021 334 1026 l 378 908 q 323 918 346 918 q 257 870 273 918 q 246 780 246 840 l 246 738 l 378 738 l 378 638 "
		},
		"“": {
			x_min: 1,
			x_max: 348.21875,
			ha: 454,
			o: "m 140 670 l 1 670 l 1 830 q 37 943 1 897 q 140 1011 74 990 l 140 947 q 82 900 97 940 q 68 810 68 861 l 140 810 l 140 670 m 348 670 l 209 670 l 209 830 q 245 943 209 897 q 348 1011 282 990 l 348 947 q 290 900 305 940 q 276 810 276 861 l 348 810 l 348 670 "
		},
		A: {
			x_min: .03125,
			x_max: 906.953125,
			ha: 1008,
			o: "m 906 0 l 756 0 l 648 303 l 251 303 l 142 0 l 0 0 l 376 1013 l 529 1013 l 906 0 m 610 421 l 452 867 l 293 421 l 610 421 "
		},
		"‘": {
			x_min: 1,
			x_max: 139.890625,
			ha: 236,
			o: "m 139 670 l 1 670 l 1 830 q 37 943 1 897 q 139 1011 74 990 l 139 947 q 82 900 97 940 q 68 810 68 861 l 139 810 l 139 670 "
		},
		ϊ: {
			x_min: -70,
			x_max: 283,
			ha: 361,
			o: "m 283 800 l 173 800 l 173 925 l 283 925 l 283 800 m 40 800 l -70 800 l -70 925 l 40 925 l 40 800 m 283 3 q 232 -10 257 -5 q 181 -15 206 -15 q 84 26 118 -15 q 41 200 41 79 l 41 737 l 166 737 l 167 215 q 171 141 167 157 q 225 101 182 101 q 247 103 238 101 q 283 112 256 104 l 283 3 "
		},
		π: {
			x_min: -.21875,
			x_max: 773.21875,
			ha: 857,
			o: "m 773 -7 l 707 -11 q 575 40 607 -11 q 552 174 552 77 l 552 226 l 552 626 l 222 626 l 222 0 l 97 0 l 97 626 l 0 626 l 0 737 l 773 737 l 773 626 l 676 626 l 676 171 q 695 103 676 117 q 773 90 714 90 l 773 -7 "
		},
		ά: {
			x_min: 0,
			x_max: 765.5625,
			ha: 809,
			o: "m 765 -4 q 698 -14 726 -14 q 564 97 586 -14 q 466 7 525 40 q 337 -26 407 -26 q 88 98 186 -26 q 0 369 0 212 q 88 637 0 525 q 337 760 184 760 q 465 727 407 760 q 563 637 524 695 l 563 738 l 685 738 l 685 222 q 693 141 685 168 q 748 94 708 94 q 765 95 760 94 l 765 -4 m 584 371 q 531 562 584 485 q 360 653 470 653 q 192 566 254 653 q 135 379 135 489 q 186 181 135 261 q 358 84 247 84 q 528 176 465 84 q 584 371 584 260 m 604 1040 l 415 819 l 332 819 l 466 1040 l 604 1040 "
		},
		O: {
			x_min: 0,
			x_max: 958,
			ha: 1057,
			o: "m 485 1041 q 834 882 702 1041 q 958 512 958 734 q 834 136 958 287 q 481 -26 702 -26 q 126 130 261 -26 q 0 504 0 279 q 127 880 0 728 q 485 1041 263 1041 m 480 98 q 731 225 638 98 q 815 504 815 340 q 733 783 815 669 q 480 912 640 912 q 226 784 321 912 q 142 504 142 670 q 226 224 142 339 q 480 98 319 98 "
		},
		n: {
			x_min: 0,
			x_max: 615,
			ha: 724,
			o: "m 615 463 l 615 0 l 490 0 l 490 454 q 453 592 490 537 q 331 656 410 656 q 178 585 240 656 q 117 421 117 514 l 117 0 l 0 0 l 0 738 l 117 738 l 117 630 q 218 728 150 693 q 359 764 286 764 q 552 675 484 764 q 615 463 615 593 "
		},
		l: {
			x_min: 41,
			x_max: 166,
			ha: 279,
			o: "m 166 0 l 41 0 l 41 1013 l 166 1013 l 166 0 "
		},
		"¤": {
			x_min: 40.09375,
			x_max: 728.796875,
			ha: 825,
			o: "m 728 304 l 649 224 l 512 363 q 383 331 458 331 q 256 363 310 331 l 119 224 l 40 304 l 177 441 q 150 553 150 493 q 184 673 150 621 l 40 818 l 119 898 l 267 749 q 321 766 291 759 q 384 773 351 773 q 447 766 417 773 q 501 749 477 759 l 649 898 l 728 818 l 585 675 q 612 618 604 648 q 621 553 621 587 q 591 441 621 491 l 728 304 m 384 682 q 280 643 318 682 q 243 551 243 604 q 279 461 243 499 q 383 423 316 423 q 487 461 449 423 q 525 553 525 500 q 490 641 525 605 q 384 682 451 682 "
		},
		κ: {
			x_min: 0,
			x_max: 632.328125,
			ha: 679,
			o: "m 632 0 l 482 0 l 225 384 l 124 288 l 124 0 l 0 0 l 0 738 l 124 738 l 124 446 l 433 738 l 596 738 l 312 466 l 632 0 "
		},
		p: {
			x_min: 0,
			x_max: 685,
			ha: 786,
			o: "m 685 364 q 598 96 685 205 q 350 -23 504 -23 q 121 89 205 -23 l 121 -278 l 0 -278 l 0 738 l 121 738 l 121 633 q 220 726 159 691 q 351 761 280 761 q 598 636 504 761 q 685 364 685 522 m 557 371 q 501 560 557 481 q 330 651 437 651 q 162 559 223 651 q 108 366 108 479 q 162 177 108 254 q 333 87 224 87 q 502 178 441 87 q 557 371 557 258 "
		},
		"‡": {
			x_min: 0,
			x_max: 777,
			ha: 835,
			o: "m 458 238 l 458 0 l 319 0 l 319 238 l 0 238 l 0 360 l 319 360 l 319 681 l 0 683 l 0 804 l 319 804 l 319 1015 l 458 1013 l 458 804 l 777 804 l 777 683 l 458 683 l 458 360 l 777 360 l 777 238 l 458 238 "
		},
		ψ: {
			x_min: 0,
			x_max: 808,
			ha: 907,
			o: "m 465 -278 l 341 -278 l 341 -15 q 87 102 180 -15 q 0 378 0 210 l 0 739 l 133 739 l 133 379 q 182 195 133 275 q 341 98 242 98 l 341 922 l 465 922 l 465 98 q 623 195 563 98 q 675 382 675 278 l 675 742 l 808 742 l 808 381 q 720 104 808 213 q 466 -13 627 -13 l 465 -278 "
		},
		η: {
			x_min: .78125,
			x_max: 697,
			ha: 810,
			o: "m 697 -278 l 572 -278 l 572 454 q 540 587 572 536 q 425 650 501 650 q 271 579 337 650 q 206 420 206 509 l 206 0 l 81 0 l 81 489 q 73 588 81 562 q 0 644 56 644 l 0 741 q 68 755 38 755 q 158 720 124 755 q 200 630 193 686 q 297 726 234 692 q 434 761 359 761 q 620 692 544 761 q 697 516 697 624 l 697 -278 "
		}
	},
	cssFontWeight: "normal",
	ascender: 1189,
	underlinePosition: -100,
	cssFontStyle: "normal",
	boundingBox: {
		yMin: -334,
		xMin: -111,
		yMax: 1189,
		xMax: 1672
	},
	resolution: 1e3,
	original_font_information: {
		postscript_name: "Helvetiker-Regular",
		version_string: "Version 1.00 2004 initial release",
		vendor_url: "http://www.magenta.gr/",
		full_font_name: "Helvetiker",
		font_family_name: "Helvetiker",
		copyright: "Copyright (c) Μagenta ltd, 2004",
		description: "",
		trademark: "",
		designer: "",
		designer_url: "",
		unique_font_identifier: "Μagenta ltd:Helvetiker:22-10-104",
		license_url: "http://www.ellak.gr/fonts/MgOpen/license.html",
		license_description: "Copyright (c) 2004 by MAGENTA Ltd. All Rights Reserved.\r\n\r\nPermission is hereby granted, free of charge, to any person obtaining a copy of the fonts accompanying this license (\"Fonts\") and associated documentation files (the \"Font Software\"), to reproduce and distribute the Font Software, including without limitation the rights to use, copy, merge, publish, distribute, and/or sell copies of the Font Software, and to permit persons to whom the Font Software is furnished to do so, subject to the following conditions: \r\n\r\nThe above copyright and this permission notice shall be included in all copies of one or more of the Font Software typefaces.\r\n\r\nThe Font Software may be modified, altered, or added to, and in particular the designs of glyphs or characters in the Fonts may be modified and additional glyphs or characters may be added to the Fonts, only if the fonts are renamed to names not containing the word \"MgOpen\", or if the modifications are accepted for inclusion in the Font Software itself by the each appointed Administrator.\r\n\r\nThis License becomes null and void to the extent applicable to Fonts or Font Software that has been modified and is distributed under the \"MgOpen\" name.\r\n\r\nThe Font Software may be sold as part of a larger software package but no copy of one or more of the Font Software typefaces may be sold by itself. \r\n\r\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL MAGENTA OR PERSONS OR BODIES IN CHARGE OF ADMINISTRATION AND MAINTENANCE OF THE FONT SOFTWARE BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE FONT SOFTWARE.",
		manufacturer_name: "Μagenta ltd",
		font_sub_family_name: "Regular"
	},
	descender: -334,
	familyName: "Helvetiker",
	lineHeight: 1522,
	underlineThickness: 50
}, Qc = {
	...window.THREE ? window.THREE : {
		BoxGeometry: r,
		CircleGeometry: s,
		DoubleSide: p,
		Group: _,
		Mesh: S,
		MeshLambertMaterial: w,
		TextGeometry: Be,
		Vector3: fe
	},
	Font: Ve,
	TextGeometry: Be
}, $c = P({
	props: {
		labelsData: { default: [] },
		labelLat: { default: "lat" },
		labelLng: { default: "lng" },
		labelAltitude: { default: .002 },
		labelText: { default: "text" },
		labelSize: { default: .5 },
		labelTypeFace: {
			default: Zc,
			onChange(e, t) {
				t.font = new Qc.Font(e);
			}
		},
		labelColor: { default: () => "lightgrey" },
		labelRotation: { default: 0 },
		labelResolution: { default: 3 },
		labelIncludeDot: { default: !0 },
		labelDotRadius: { default: .1 },
		labelDotOrientation: { default: () => "bottom" },
		labelsTransitionDuration: {
			default: 1e3,
			triggerUpdate: !1
		}
	},
	init(e, t, { tweenGroup: n }) {
		W(e), t.scene = e, t.tweenGroup = n;
		let r = new Qc.CircleGeometry(1, 32);
		t.dataMapper = new $s(e, { objBindAttr: "__threeObjLabel" }).onCreateObj(() => {
			let e = new Qc.MeshLambertMaterial();
			e.side = p;
			let t = new Qc.Group();
			t.add(new Qc.Mesh(r, e));
			let n = new Qc.Mesh(void 0, e);
			t.add(n);
			let i = new Qc.Mesh();
			return i.visible = !1, n.add(i), t.__globeObjType = "label", t;
		});
	},
	update(e, t) {
		let n = B(e.labelLat), r = B(e.labelLng), i = B(e.labelAltitude), a = B(e.labelText), o = B(e.labelSize), s = B(e.labelRotation), c = B(e.labelColor), l = B(e.labelIncludeDot), u = B(e.labelDotRadius), d = B(e.labelDotOrientation), f = /* @__PURE__ */ new Set([
			"right",
			"top",
			"bottom"
		]), p = 2 * Math.PI * G / 360, m = ["labelTypeFace", "labelResolution"].some((e) => t.hasOwnProperty(e));
		e.dataMapper.onUpdateObj((t, h) => {
			let [g, _] = t.children, [v] = _.children, y = c(h), b = qs(y);
			_.material.color.set(Ks(y)), _.material.transparent = b < 1, _.material.opacity = b;
			let x = l(h), S = d(h);
			!x || !f.has(S) && (S = "bottom");
			let C = x ? +u(h) * p : 1e-12;
			g.scale.x = g.scale.y = C;
			let w = a(h), T = +o(h) * p, E = JSON.stringify([
				w,
				T,
				S === "right"
			]);
			if ((m || E !== _.__textKey) && (_.__textKey = E, _.geometry && _.geometry.dispose(), _.geometry = new Qc.TextGeometry(w, {
				font: e.font,
				size: T,
				depth: 0,
				bevelEnabled: !0,
				bevelThickness: 0,
				bevelSize: 0,
				curveSegments: e.labelResolution
			}), v.geometry && v.geometry.dispose(), _.geometry.computeBoundingBox(), v.geometry = new Qc.BoxGeometry(...new Qc.Vector3().subVectors(_.geometry.boundingBox.max, _.geometry.boundingBox.min).clampScalar(0, 1e400).toArray()), S !== "right" && _.geometry.center()), x) {
				let e = C + T / 2;
				S === "right" && (_.position.x = e), _.position.y = {
					right: -T / 2,
					top: e + T / 2,
					bottom: -e - T / 2
				}[S];
			}
			let D = (n) => {
				let { lat: r, lng: i, alt: a, rot: o, scale: s } = t.__currentTargetD = n;
				Object.assign(t.position, Fs(r, i, a)), t.lookAt(e.scene.localToWorld(new Qc.Vector3(0, 0, 0))), t.rotateY(Math.PI), t.rotateZ(-o * Math.PI / 180), t.scale.x = t.scale.y = t.scale.z = s;
			}, O = {
				lat: +n(h),
				lng: +r(h),
				alt: +i(h),
				rot: +s(h),
				scale: 1
			}, k = t.__currentTargetD || Object.assign({}, O, { scale: 1e-12 });
			Object.keys(O).some((e) => k[e] !== O[e]) && (!e.labelsTransitionDuration || e.labelsTransitionDuration < 0 ? D(O) : e.tweenGroup.add(new Zt(k).to(O, e.labelsTransitionDuration).easing(F.Quadratic.InOut).onUpdate(D).onComplete(function() {
				e.tweenGroup.remove(this);
			}).start()));
		}).digest(e.labelsData);
	}
}), el = {
	...window.THREE ? window.THREE : {},
	CSS2DObject: me
}, tl = P({
	props: {
		htmlElementsData: { default: [] },
		htmlLat: { default: "lat" },
		htmlLng: { default: "lng" },
		htmlAltitude: { default: 0 },
		htmlElement: {},
		htmlElementVisibilityModifier: { triggerUpdate: !1 },
		htmlTransitionDuration: {
			default: 1e3,
			triggerUpdate: !1
		},
		isBehindGlobe: {
			onChange() {
				this.updateObjVisibility();
			},
			triggerUpdate: !1
		}
	},
	methods: { updateObjVisibility(e, t) {
		e.dataMapper && (t ? [t] : e.dataMapper.entries().map(([, e]) => e).filter((e) => e)).forEach((t) => {
			let n = !e.isBehindGlobe || !e.isBehindGlobe(t.position);
			e.htmlElementVisibilityModifier ? (t.visible = !0, e.htmlElementVisibilityModifier(t.element, n)) : t.visible = n;
		});
	} },
	init(e, t, { tweenGroup: n }) {
		W(e), t.scene = e, t.tweenGroup = n, t.dataMapper = new $s(e, { objBindAttr: "__threeObjHtml" }).onCreateObj((e) => {
			let n = B(t.htmlElement)(e), r = new el.CSS2DObject(n);
			return r.__globeObjType = "html", r;
		});
	},
	update(e, t) {
		let n = B(e.htmlLat), r = B(e.htmlLng), i = B(e.htmlAltitude);
		t.hasOwnProperty("htmlElement") && e.dataMapper.clear(), e.dataMapper.onUpdateObj((t, a) => {
			let o = (e) => {
				let { alt: n, lat: r, lng: i } = t.__currentTargetD = e;
				Object.assign(t.position, Fs(r, i, n)), this.updateObjVisibility(t);
			}, s = {
				lat: +n(a),
				lng: +r(a),
				alt: +i(a)
			};
			!e.htmlTransitionDuration || e.htmlTransitionDuration < 0 || !t.__currentTargetD ? o(s) : e.tweenGroup.add(new Zt(t.__currentTargetD).to(s, e.htmlTransitionDuration).easing(F.Quadratic.InOut).onUpdate(o).onComplete(function() {
				e.tweenGroup.remove(this);
			}).start());
		}).digest(e.htmlElementsData);
	}
}), nl = window.THREE ? window.THREE : {
	Group: _,
	Mesh: S,
	MeshLambertMaterial: w,
	SphereGeometry: se
}, rl = P({
	props: {
		objectsData: { default: [] },
		objectLat: { default: "lat" },
		objectLng: { default: "lng" },
		objectAltitude: { default: .01 },
		objectFacesSurface: { default: !0 },
		objectRotation: {},
		objectThreeObject: { default: new nl.Mesh(new nl.SphereGeometry(1, 16, 8), new nl.MeshLambertMaterial({
			color: "#ffffaa",
			transparent: !0,
			opacity: .7
		})) }
	},
	init(e, t) {
		W(e), t.scene = e, t.dataMapper = new $s(e, { objBindAttr: "__threeObjObject" }).onCreateObj((e) => {
			let n = B(t.objectThreeObject)(e);
			t.objectThreeObject === n && (n = n.clone());
			let r = new nl.Group();
			return r.add(n), r.__globeObjType = "object", r;
		});
	},
	update(e, t) {
		let n = B(e.objectLat), r = B(e.objectLng), i = B(e.objectAltitude), a = B(e.objectFacesSurface), o = B(e.objectRotation);
		t.hasOwnProperty("objectThreeObject") && e.dataMapper.clear(), e.dataMapper.onUpdateObj((e, t) => {
			let s = +n(t), c = +r(t), l = +i(t);
			Object.assign(e.position, Fs(s, c, l)), a(t) ? e.setRotationFromEuler(new m(Ls(-s), Ls(c), 0, "YXZ")) : e.rotation.set(0, 0, 0);
			let u = e.children[0], d = o(t);
			d && u.setRotationFromEuler(new m(Ls(d.x || 0), Ls(d.y || 0), Ls(d.z || 0)));
		}).digest(e.objectsData);
	}
}), il = P({
	props: {
		customLayerData: { default: [] },
		customThreeObject: {},
		customThreeObjectUpdate: { triggerUpdate: !1 }
	},
	init(e, t) {
		W(e), t.scene = e, t.dataMapper = new $s(e, { objBindAttr: "__threeObjCustom" }).onCreateObj((e) => {
			let n = B(t.customThreeObject)(e, G);
			return n && (t.customThreeObject === n && (n = n.clone()), n.__globeObjType = "custom"), n;
		});
	},
	update(e, t) {
		e.customThreeObjectUpdate || W(e.scene);
		let n = B(e.customThreeObjectUpdate);
		t.hasOwnProperty("customThreeObject") && e.dataMapper.clear(), e.dataMapper.onUpdateObj((e, t) => n(e, t, G)).digest(e.customLayerData);
	}
}), al = window.THREE ? window.THREE : {
	Camera: o,
	Group: _,
	Vector2: de,
	Vector3: fe
}, ol = [
	"globeLayer",
	"pointsLayer",
	"arcsLayer",
	"hexBinLayer",
	"heatmapsLayer",
	"polygonsLayer",
	"hexedPolygonsLayer",
	"pathsLayer",
	"tilesLayer",
	"particlesLayer",
	"ringsLayer",
	"labelsLayer",
	"htmlElementsLayer",
	"objectsLayer",
	"customLayer"
], sl = Ns("globeLayer", Gs), cl = Object.assign(...[
	"globeImageUrl",
	"bumpImageUrl",
	"globeCurvatureResolution",
	"globeTileEngineUrl",
	"globeTileEngineMaxLevel",
	"showGlobe",
	"showGraticules",
	"showAtmosphere",
	"atmosphereColor",
	"atmosphereAltitude"
].map((e) => ({ [e]: sl.linkProp(e) }))), ll = Object.assign(...["globeMaterial", "globeTileEngineClearCache"].map((e) => ({ [e]: sl.linkMethod(e) }))), ul = Ns("pointsLayer", rc), dl = Object.assign(...[
	"pointsData",
	"pointLat",
	"pointLng",
	"pointColor",
	"pointAltitude",
	"pointRadius",
	"pointResolution",
	"pointsMerge",
	"pointsTransitionDuration"
].map((e) => ({ [e]: ul.linkProp(e) }))), fl = Ns("arcsLayer", dc), pl = Object.assign(...[
	"arcsData",
	"arcStartLat",
	"arcStartLng",
	"arcStartAltitude",
	"arcEndLat",
	"arcEndLng",
	"arcEndAltitude",
	"arcColor",
	"arcAltitude",
	"arcAltitudeAutoScale",
	"arcStroke",
	"arcCurveResolution",
	"arcCircularResolution",
	"arcDashLength",
	"arcDashGap",
	"arcDashInitialGap",
	"arcDashAnimateTime",
	"arcsTransitionDuration"
].map((e) => ({ [e]: fl.linkProp(e) }))), ml = Ns("hexBinLayer", hc), hl = Object.assign(...[
	"hexBinPointsData",
	"hexBinPointLat",
	"hexBinPointLng",
	"hexBinPointWeight",
	"hexBinResolution",
	"hexMargin",
	"hexTopCurvatureResolution",
	"hexTopColor",
	"hexSideColor",
	"hexAltitude",
	"hexBinMerge",
	"hexTransitionDuration"
].map((e) => ({ [e]: ml.linkProp(e) }))), gl = Ns("heatmapsLayer", Oc), _l = Object.assign(...[
	"heatmapsData",
	"heatmapPoints",
	"heatmapPointLat",
	"heatmapPointLng",
	"heatmapPointWeight",
	"heatmapBandwidth",
	"heatmapColorFn",
	"heatmapColorSaturation",
	"heatmapBaseAltitude",
	"heatmapTopAltitude",
	"heatmapsTransitionDuration"
].map((e) => ({ [e]: gl.linkProp(e) }))), vl = Ns("hexedPolygonsLayer", Fc), yl = Object.assign(...[
	"hexPolygonsData",
	"hexPolygonGeoJsonGeometry",
	"hexPolygonColor",
	"hexPolygonAltitude",
	"hexPolygonResolution",
	"hexPolygonMargin",
	"hexPolygonUseDots",
	"hexPolygonCurvatureResolution",
	"hexPolygonDotResolution",
	"hexPolygonsTransitionDuration"
].map((e) => ({ [e]: vl.linkProp(e) }))), bl = Ns("polygonsLayer", Ac), xl = Object.assign(...[
	"polygonsData",
	"polygonGeoJsonGeometry",
	"polygonCapColor",
	"polygonCapMaterial",
	"polygonSideColor",
	"polygonSideMaterial",
	"polygonStrokeColor",
	"polygonAltitude",
	"polygonCapCurvatureResolution",
	"polygonsTransitionDuration"
].map((e) => ({ [e]: bl.linkProp(e) }))), Sl = Ns("pathsLayer", Bc), Cl = Object.assign(...[
	"pathsData",
	"pathPoints",
	"pathPointLat",
	"pathPointLng",
	"pathPointAlt",
	"pathResolution",
	"pathColor",
	"pathStroke",
	"pathDashLength",
	"pathDashGap",
	"pathDashInitialGap",
	"pathDashAnimateTime",
	"pathTransitionDuration"
].map((e) => ({ [e]: Sl.linkProp(e) }))), wl = Ns("tilesLayer", Hc), Tl = Object.assign(...[
	"tilesData",
	"tileLat",
	"tileLng",
	"tileAltitude",
	"tileWidth",
	"tileHeight",
	"tileUseGlobeProjection",
	"tileMaterial",
	"tileCurvatureResolution",
	"tilesTransitionDuration"
].map((e) => ({ [e]: wl.linkProp(e) }))), El = Ns("particlesLayer", Gc), Dl = Object.assign(...[
	"particlesData",
	"particlesList",
	"particleLat",
	"particleLng",
	"particleAltitude",
	"particlesSize",
	"particlesSizeAttenuation",
	"particlesColor",
	"particlesTexture"
].map((e) => ({ [e]: El.linkProp(e) }))), Ol = Ns("ringsLayer", Xc), kl = Object.assign(...[
	"ringsData",
	"ringLat",
	"ringLng",
	"ringAltitude",
	"ringColor",
	"ringResolution",
	"ringMaxRadius",
	"ringPropagationSpeed",
	"ringRepeatPeriod"
].map((e) => ({ [e]: Ol.linkProp(e) }))), Al = Ns("labelsLayer", $c), jl = Object.assign(...[
	"labelsData",
	"labelLat",
	"labelLng",
	"labelAltitude",
	"labelRotation",
	"labelText",
	"labelSize",
	"labelTypeFace",
	"labelColor",
	"labelResolution",
	"labelIncludeDot",
	"labelDotRadius",
	"labelDotOrientation",
	"labelsTransitionDuration"
].map((e) => ({ [e]: Al.linkProp(e) }))), Ml = Ns("htmlElementsLayer", tl), Nl = Object.assign(...[
	"htmlElementsData",
	"htmlLat",
	"htmlLng",
	"htmlAltitude",
	"htmlElement",
	"htmlElementVisibilityModifier",
	"htmlTransitionDuration"
].map((e) => ({ [e]: Ml.linkProp(e) }))), Pl = Ns("objectsLayer", rl), Fl = Object.assign(...[
	"objectsData",
	"objectLat",
	"objectLng",
	"objectAltitude",
	"objectRotation",
	"objectFacesSurface",
	"objectThreeObject"
].map((e) => ({ [e]: Pl.linkProp(e) }))), Il = Ns("customLayer", il), Ll = Object.assign(...[
	"customLayerData",
	"customThreeObject",
	"customThreeObjectUpdate"
].map((e) => ({ [e]: Il.linkProp(e) }))), Rl = P({
	props: {
		onGlobeReady: { triggerUpdate: !1 },
		rendererSize: {
			default: new al.Vector2(window.innerWidth, window.innerHeight),
			onChange(e, t) {
				t.pathsLayer.rendererSize(e);
			},
			triggerUpdate: !1
		},
		...cl,
		...dl,
		...pl,
		...hl,
		..._l,
		...xl,
		...yl,
		...Cl,
		...Tl,
		...Dl,
		...kl,
		...jl,
		...Nl,
		...Fl,
		...Ll
	},
	methods: {
		getGlobeRadius: Ps,
		getCoords: (e, ...t) => Fs(...t),
		toGeoCoords: (e, ...t) => Is(...t),
		setPointOfView: (e, t) => {
			let n = t instanceof al.Camera ? t.position : t, r = Ps(), i;
			if (e.scene && n) {
				let t, a, o, s;
				i = (i) => {
					t === void 0 && (t = n.clone().applyMatrix4(e.scene.matrixWorld.clone().invert())), a === void 0 && (a = t.length()), o === void 0 && (o = Math.sqrt(a ** 2 - r ** 2)), s === void 0 && (s = Math.acos(o / a));
					let c = t.distanceTo(i);
					if (c < o) return !1;
					let l = i.length();
					return Math.acos((a ** 2 + c ** 2 - l ** 2) / (2 * a * c)) < s;
				};
			}
			e.layersThatNeedUpdatePov.forEach((e) => e.updatePov(t)), e.layersThatNeedBehindGlobeChecker.forEach((e) => e.isBehindGlobe(i));
		},
		pauseAnimation: function(e) {
			return e.animationFrameRequestId !== null && (cancelAnimationFrame(e.animationFrameRequestId), e.animationFrameRequestId = null), e.pausableLayers.forEach((e) => e.pauseAnimation?.()), this;
		},
		resumeAnimation: function(e) {
			return e.animationFrameRequestId === null && this._animationCycle(), e.pausableLayers.forEach((e) => e.resumeAnimation?.()), this;
		},
		_animationCycle(e) {
			e.animationFrameRequestId = requestAnimationFrame(this._animationCycle), e.tweenGroup.update();
		},
		_destructor: function(e) {
			this.pauseAnimation(), e.destructableLayers.forEach((e) => e._destructor());
		},
		...ll
	},
	stateInit: () => {
		let e = new qt(), t = { tweenGroup: e }, n = {
			globeLayer: Gs(t),
			pointsLayer: rc(t),
			arcsLayer: dc(t),
			hexBinLayer: hc(t),
			heatmapsLayer: Oc(t),
			polygonsLayer: Ac(t),
			hexedPolygonsLayer: Fc(t),
			pathsLayer: Bc(t),
			tilesLayer: Hc(t),
			particlesLayer: Gc(t),
			ringsLayer: Xc(t),
			labelsLayer: $c(t),
			htmlElementsLayer: tl(t),
			objectsLayer: rl(t),
			customLayer: il(t)
		};
		return {
			tweenGroup: e,
			...n,
			layersThatNeedUpdatePov: Object.values(n).filter((e) => e.hasOwnProperty("updatePov")),
			layersThatNeedBehindGlobeChecker: Object.values(n).filter((e) => e.hasOwnProperty("isBehindGlobe")),
			destructableLayers: Object.values(n).filter((e) => e.hasOwnProperty("_destructor")),
			pausableLayers: Object.values(n).filter((e) => e.hasOwnProperty("pauseAnimation"))
		};
	},
	init(e, t, { animateIn: n = !0, waitForGlobeReady: r = !0 }) {
		W(e), t.scene = e, t.scene.visible = !1, ol.forEach((e) => {
			let n = new al.Group();
			t.scene.add(n), t[e](n);
		});
		let i = () => {
			if (n) {
				t.scene.scale.set(1e-6, 1e-6, 1e-6), t.tweenGroup.add(new Zt({ k: 1e-6 }).to({ k: 1 }, 600).easing(F.Quadratic.Out).onUpdate(({ k: e }) => t.scene.scale.set(e, e, e)).onComplete(function() {
					t.tweenGroup.remove(this);
				}).start());
				let e = new al.Vector3(0, 1, 0);
				t.tweenGroup.add(new Zt({ rot: Math.PI * 2 }).to({ rot: 0 }, 1200).easing(F.Quintic.Out).onUpdate(({ rot: n }) => t.scene.setRotationFromAxisAngle(e, n)).onComplete(function() {
					t.tweenGroup.remove(this);
				}).start());
			}
			t.scene.visible = !0, t.onGlobeReady && t.onGlobeReady();
		};
		r ? t.globeLayer.onReady(i) : i(), this._animationCycle();
	},
	update(e) {}
});
function zl(e, t = Object, n = !1) {
	class r extends t {
		constructor(...t) {
			super(...t), this.__kapsuleInstance = new e(...n ? [this] : [], ...t);
		}
	}
	let i = e();
	return i._destructor?.(), Object.keys(i).forEach((e) => r.prototype[e] = function(...t) {
		let n = this.__kapsuleInstance[e](...t);
		return n === this.__kapsuleInstance ? this : n;
	}), r;
}
var Bl = zl(Rl, (window.THREE ? window.THREE : { Group: _ }).Group, !0);
// node_modules/@babel/runtime/helpers/esm/extends.js
function Vl() {
	return Vl = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, Vl.apply(null, arguments);
}
// node_modules/@babel/runtime/helpers/esm/assertThisInitialized.js
function Hl(e) {
	if (e === void 0) throw ReferenceError("this hasn't been initialised - super() hasn't been called");
	return e;
}
// node_modules/@babel/runtime/helpers/esm/setPrototypeOf.js
function Ul(e, t) {
	return Ul = Object.setPrototypeOf ? Object.setPrototypeOf.bind() : function(e, t) {
		return e.__proto__ = t, e;
	}, Ul(e, t);
}
// node_modules/@babel/runtime/helpers/esm/inheritsLoose.js
function Wl(e, t) {
	e.prototype = Object.create(t.prototype), e.prototype.constructor = e, Ul(e, t);
}
// node_modules/@babel/runtime/helpers/esm/getPrototypeOf.js
function Gl(e) {
	return Gl = Object.setPrototypeOf ? Object.getPrototypeOf.bind() : function(e) {
		return e.__proto__ || Object.getPrototypeOf(e);
	}, Gl(e);
}
// node_modules/@babel/runtime/helpers/esm/isNativeFunction.js
function Kl(e) {
	try {
		return Function.toString.call(e).indexOf("[native code]") !== -1;
	} catch {
		return typeof e == "function";
	}
}
// node_modules/@babel/runtime/helpers/esm/isNativeReflectConstruct.js
function ql() {
	try {
		var e = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
	} catch {}
	return (ql = function() {
		return !!e;
	})();
}
// node_modules/@babel/runtime/helpers/esm/construct.js
function Jl(e, t, n) {
	if (ql()) return Reflect.construct.apply(null, arguments);
	var r = [null];
	r.push.apply(r, t);
	var i = new (e.bind.apply(e, r))();
	return n && Ul(i, n.prototype), i;
}
// node_modules/@babel/runtime/helpers/esm/wrapNativeSuper.js
function Yl(e) {
	var t = typeof Map == "function" ? /* @__PURE__ */ new Map() : void 0;
	return Yl = function(e) {
		if (e === null || !Kl(e)) return e;
		if (typeof e != "function") throw TypeError("Super expression must either be null or a function");
		if (t !== void 0) {
			if (t.has(e)) return t.get(e);
			t.set(e, n);
		}
		function n() {
			return Jl(e, arguments, Gl(this).constructor);
		}
		return n.prototype = Object.create(e.prototype, { constructor: {
			value: n,
			enumerable: !1,
			writable: !0,
			configurable: !0
		} }), Ul(n, e);
	}, Yl(e);
}
// node_modules/polished/dist/polished.esm.js
var Xl = {
	1: "Passed invalid arguments to hsl, please pass multiple numbers e.g. hsl(360, 0.75, 0.4) or an object e.g. rgb({ hue: 255, saturation: 0.4, lightness: 0.75 }).\n\n",
	2: "Passed invalid arguments to hsla, please pass multiple numbers e.g. hsla(360, 0.75, 0.4, 0.7) or an object e.g. rgb({ hue: 255, saturation: 0.4, lightness: 0.75, alpha: 0.7 }).\n\n",
	3: "Passed an incorrect argument to a color function, please pass a string representation of a color.\n\n",
	4: "Couldn't generate valid rgb string from %s, it returned %s.\n\n",
	5: "Couldn't parse the color string. Please provide the color as a string in hex, rgb, rgba, hsl or hsla notation.\n\n",
	6: "Passed invalid arguments to rgb, please pass multiple numbers e.g. rgb(255, 205, 100) or an object e.g. rgb({ red: 255, green: 205, blue: 100 }).\n\n",
	7: "Passed invalid arguments to rgba, please pass multiple numbers e.g. rgb(255, 205, 100, 0.75) or an object e.g. rgb({ red: 255, green: 205, blue: 100, alpha: 0.75 }).\n\n",
	8: "Passed invalid argument to toColorString, please pass a RgbColor, RgbaColor, HslColor or HslaColor object.\n\n",
	9: "Please provide a number of steps to the modularScale helper.\n\n",
	10: "Please pass a number or one of the predefined scales to the modularScale helper as the ratio.\n\n",
	11: "Invalid value passed as base to modularScale, expected number or em string but got \"%s\"\n\n",
	12: "Expected a string ending in \"px\" or a number passed as the first argument to %s(), got \"%s\" instead.\n\n",
	13: "Expected a string ending in \"px\" or a number passed as the second argument to %s(), got \"%s\" instead.\n\n",
	14: "Passed invalid pixel value (\"%s\") to %s(), please pass a value like \"12px\" or 12.\n\n",
	15: "Passed invalid base value (\"%s\") to %s(), please pass a value like \"12px\" or 12.\n\n",
	16: "You must provide a template to this method.\n\n",
	17: "You passed an unsupported selector state to this method.\n\n",
	18: "minScreen and maxScreen must be provided as stringified numbers with the same units.\n\n",
	19: "fromSize and toSize must be provided as stringified numbers with the same units.\n\n",
	20: "expects either an array of objects or a single object with the properties prop, fromSize, and toSize.\n\n",
	21: "expects the objects in the first argument array to have the properties `prop`, `fromSize`, and `toSize`.\n\n",
	22: "expects the first argument object to have the properties `prop`, `fromSize`, and `toSize`.\n\n",
	23: "fontFace expects a name of a font-family.\n\n",
	24: "fontFace expects either the path to the font file(s) or a name of a local copy.\n\n",
	25: "fontFace expects localFonts to be an array.\n\n",
	26: "fontFace expects fileFormats to be an array.\n\n",
	27: "radialGradient requries at least 2 color-stops to properly render.\n\n",
	28: "Please supply a filename to retinaImage() as the first argument.\n\n",
	29: "Passed invalid argument to triangle, please pass correct pointingDirection e.g. 'right'.\n\n",
	30: "Passed an invalid value to `height` or `width`. Please provide a pixel based unit.\n\n",
	31: "The animation shorthand only takes 8 arguments. See the specification for more information: http://mdn.io/animation\n\n",
	32: "To pass multiple animations please supply them in arrays, e.g. animation(['rotate', '2s'], ['move', '1s'])\nTo pass a single animation please supply them in simple values, e.g. animation('rotate', '2s')\n\n",
	33: "The animation shorthand arrays can only have 8 elements. See the specification for more information: http://mdn.io/animation\n\n",
	34: "borderRadius expects a radius value as a string or number as the second argument.\n\n",
	35: "borderRadius expects one of \"top\", \"bottom\", \"left\" or \"right\" as the first argument.\n\n",
	36: "Property must be a string value.\n\n",
	37: "Syntax Error at %s.\n\n",
	38: "Formula contains a function that needs parentheses at %s.\n\n",
	39: "Formula is missing closing parenthesis at %s.\n\n",
	40: "Formula has too many closing parentheses at %s.\n\n",
	41: "All values in a formula must have the same unit or be unitless.\n\n",
	42: "Please provide a number of steps to the modularScale helper.\n\n",
	43: "Please pass a number or one of the predefined scales to the modularScale helper as the ratio.\n\n",
	44: "Invalid value passed as base to modularScale, expected number or em/rem string but got %s.\n\n",
	45: "Passed invalid argument to hslToColorString, please pass a HslColor or HslaColor object.\n\n",
	46: "Passed invalid argument to rgbToColorString, please pass a RgbColor or RgbaColor object.\n\n",
	47: "minScreen and maxScreen must be provided as stringified numbers with the same units.\n\n",
	48: "fromSize and toSize must be provided as stringified numbers with the same units.\n\n",
	49: "Expects either an array of objects or a single object with the properties prop, fromSize, and toSize.\n\n",
	50: "Expects the objects in the first argument array to have the properties prop, fromSize, and toSize.\n\n",
	51: "Expects the first argument object to have the properties prop, fromSize, and toSize.\n\n",
	52: "fontFace expects either the path to the font file(s) or a name of a local copy.\n\n",
	53: "fontFace expects localFonts to be an array.\n\n",
	54: "fontFace expects fileFormats to be an array.\n\n",
	55: "fontFace expects a name of a font-family.\n\n",
	56: "linearGradient requries at least 2 color-stops to properly render.\n\n",
	57: "radialGradient requries at least 2 color-stops to properly render.\n\n",
	58: "Please supply a filename to retinaImage() as the first argument.\n\n",
	59: "Passed invalid argument to triangle, please pass correct pointingDirection e.g. 'right'.\n\n",
	60: "Passed an invalid value to `height` or `width`. Please provide a pixel based unit.\n\n",
	61: "Property must be a string value.\n\n",
	62: "borderRadius expects a radius value as a string or number as the second argument.\n\n",
	63: "borderRadius expects one of \"top\", \"bottom\", \"left\" or \"right\" as the first argument.\n\n",
	64: "The animation shorthand only takes 8 arguments. See the specification for more information: http://mdn.io/animation.\n\n",
	65: "To pass multiple animations please supply them in arrays, e.g. animation(['rotate', '2s'], ['move', '1s'])\\nTo pass a single animation please supply them in simple values, e.g. animation('rotate', '2s').\n\n",
	66: "The animation shorthand arrays can only have 8 elements. See the specification for more information: http://mdn.io/animation.\n\n",
	67: "You must provide a template to this method.\n\n",
	68: "You passed an unsupported selector state to this method.\n\n",
	69: "Expected a string ending in \"px\" or a number passed as the first argument to %s(), got %s instead.\n\n",
	70: "Expected a string ending in \"px\" or a number passed as the second argument to %s(), got %s instead.\n\n",
	71: "Passed invalid pixel value %s to %s(), please pass a value like \"12px\" or 12.\n\n",
	72: "Passed invalid base value %s to %s(), please pass a value like \"12px\" or 12.\n\n",
	73: "Please provide a valid CSS variable.\n\n",
	74: "CSS variable not found and no default was provided.\n\n",
	75: "important requires a valid style object, got a %s instead.\n\n",
	76: "fromSize and toSize must be provided as stringified numbers with the same units as minScreen and maxScreen.\n\n",
	77: "remToPx expects a value in \"rem\" but you provided it in \"%s\".\n\n",
	78: "base must be set in \"px\" or \"%\" but you set it in \"%s\".\n"
};
function Zl() {
	for (var e = [...arguments], t = e[0], n = [], r = 1; r < e.length; r += 1) n.push(e[r]);
	return n.forEach(function(e) {
		t = t.replace(/%[a-z]/, e);
	}), t;
}
var Ql = /*#__PURE__*/ function(e) {
	Wl(t, e);
	function t(t) {
		var n;
		if (process.env.NODE_ENV === "production") n = e.call(this, "An error occurred. See https://github.com/styled-components/polished/blob/main/src/internalHelpers/errors.md#" + t + " for more information.") || this;
		else {
			var r = [...arguments].slice(1);
			n = e.call(this, Zl.apply(void 0, [Xl[t]].concat(r))) || this;
		}
		return Hl(n);
	}
	return t;
}(/*#__PURE__*/ Yl(Error));
function $l(e) {
	return Math.round(e * 255);
}
function eu(e, t, n) {
	return $l(e) + "," + $l(t) + "," + $l(n);
}
function tu(e, t, n, r) {
	if (r === void 0 && (r = eu), t === 0) return r(n, n, n);
	var i = (e % 360 + 360) % 360 / 60, a = (1 - Math.abs(2 * n - 1)) * t, o = a * (1 - Math.abs(i % 2 - 1)), s = 0, c = 0, l = 0;
	i >= 0 && i < 1 ? (s = a, c = o) : i >= 1 && i < 2 ? (s = o, c = a) : i >= 2 && i < 3 ? (c = a, l = o) : i >= 3 && i < 4 ? (c = o, l = a) : i >= 4 && i < 5 ? (s = o, l = a) : i >= 5 && i < 6 && (s = a, l = o);
	var u = n - a / 2, d = s + u, f = c + u, p = l + u;
	return r(d, f, p);
}
var nu = {
	aliceblue: "f0f8ff",
	antiquewhite: "faebd7",
	aqua: "00ffff",
	aquamarine: "7fffd4",
	azure: "f0ffff",
	beige: "f5f5dc",
	bisque: "ffe4c4",
	black: "000",
	blanchedalmond: "ffebcd",
	blue: "0000ff",
	blueviolet: "8a2be2",
	brown: "a52a2a",
	burlywood: "deb887",
	cadetblue: "5f9ea0",
	chartreuse: "7fff00",
	chocolate: "d2691e",
	coral: "ff7f50",
	cornflowerblue: "6495ed",
	cornsilk: "fff8dc",
	crimson: "dc143c",
	cyan: "00ffff",
	darkblue: "00008b",
	darkcyan: "008b8b",
	darkgoldenrod: "b8860b",
	darkgray: "a9a9a9",
	darkgreen: "006400",
	darkgrey: "a9a9a9",
	darkkhaki: "bdb76b",
	darkmagenta: "8b008b",
	darkolivegreen: "556b2f",
	darkorange: "ff8c00",
	darkorchid: "9932cc",
	darkred: "8b0000",
	darksalmon: "e9967a",
	darkseagreen: "8fbc8f",
	darkslateblue: "483d8b",
	darkslategray: "2f4f4f",
	darkslategrey: "2f4f4f",
	darkturquoise: "00ced1",
	darkviolet: "9400d3",
	deeppink: "ff1493",
	deepskyblue: "00bfff",
	dimgray: "696969",
	dimgrey: "696969",
	dodgerblue: "1e90ff",
	firebrick: "b22222",
	floralwhite: "fffaf0",
	forestgreen: "228b22",
	fuchsia: "ff00ff",
	gainsboro: "dcdcdc",
	ghostwhite: "f8f8ff",
	gold: "ffd700",
	goldenrod: "daa520",
	gray: "808080",
	green: "008000",
	greenyellow: "adff2f",
	grey: "808080",
	honeydew: "f0fff0",
	hotpink: "ff69b4",
	indianred: "cd5c5c",
	indigo: "4b0082",
	ivory: "fffff0",
	khaki: "f0e68c",
	lavender: "e6e6fa",
	lavenderblush: "fff0f5",
	lawngreen: "7cfc00",
	lemonchiffon: "fffacd",
	lightblue: "add8e6",
	lightcoral: "f08080",
	lightcyan: "e0ffff",
	lightgoldenrodyellow: "fafad2",
	lightgray: "d3d3d3",
	lightgreen: "90ee90",
	lightgrey: "d3d3d3",
	lightpink: "ffb6c1",
	lightsalmon: "ffa07a",
	lightseagreen: "20b2aa",
	lightskyblue: "87cefa",
	lightslategray: "789",
	lightslategrey: "789",
	lightsteelblue: "b0c4de",
	lightyellow: "ffffe0",
	lime: "0f0",
	limegreen: "32cd32",
	linen: "faf0e6",
	magenta: "f0f",
	maroon: "800000",
	mediumaquamarine: "66cdaa",
	mediumblue: "0000cd",
	mediumorchid: "ba55d3",
	mediumpurple: "9370db",
	mediumseagreen: "3cb371",
	mediumslateblue: "7b68ee",
	mediumspringgreen: "00fa9a",
	mediumturquoise: "48d1cc",
	mediumvioletred: "c71585",
	midnightblue: "191970",
	mintcream: "f5fffa",
	mistyrose: "ffe4e1",
	moccasin: "ffe4b5",
	navajowhite: "ffdead",
	navy: "000080",
	oldlace: "fdf5e6",
	olive: "808000",
	olivedrab: "6b8e23",
	orange: "ffa500",
	orangered: "ff4500",
	orchid: "da70d6",
	palegoldenrod: "eee8aa",
	palegreen: "98fb98",
	paleturquoise: "afeeee",
	palevioletred: "db7093",
	papayawhip: "ffefd5",
	peachpuff: "ffdab9",
	peru: "cd853f",
	pink: "ffc0cb",
	plum: "dda0dd",
	powderblue: "b0e0e6",
	purple: "800080",
	rebeccapurple: "639",
	red: "f00",
	rosybrown: "bc8f8f",
	royalblue: "4169e1",
	saddlebrown: "8b4513",
	salmon: "fa8072",
	sandybrown: "f4a460",
	seagreen: "2e8b57",
	seashell: "fff5ee",
	sienna: "a0522d",
	silver: "c0c0c0",
	skyblue: "87ceeb",
	slateblue: "6a5acd",
	slategray: "708090",
	slategrey: "708090",
	snow: "fffafa",
	springgreen: "00ff7f",
	steelblue: "4682b4",
	tan: "d2b48c",
	teal: "008080",
	thistle: "d8bfd8",
	tomato: "ff6347",
	turquoise: "40e0d0",
	violet: "ee82ee",
	wheat: "f5deb3",
	white: "fff",
	whitesmoke: "f5f5f5",
	yellow: "ff0",
	yellowgreen: "9acd32"
};
function ru(e) {
	if (typeof e != "string") return e;
	var t = e.toLowerCase();
	return nu[t] ? "#" + nu[t] : e;
}
var iu = /^#[a-fA-F0-9]{6}$/, au = /^#[a-fA-F0-9]{8}$/, ou = /^#[a-fA-F0-9]{3}$/, su = /^#[a-fA-F0-9]{4}$/, cu = /^rgb\(\s*(\d{1,3})\s*(?:,)?\s*(\d{1,3})\s*(?:,)?\s*(\d{1,3})\s*\)$/i, lu = /^rgb(?:a)?\(\s*(\d{1,3})\s*(?:,)?\s*(\d{1,3})\s*(?:,)?\s*(\d{1,3})\s*(?:,|\/)\s*([-+]?\d*[.]?\d+[%]?)\s*\)$/i, uu = /^hsl\(\s*(\d{0,3}[.]?[0-9]+(?:deg)?)\s*(?:,)?\s*(\d{1,3}[.]?[0-9]?)%\s*(?:,)?\s*(\d{1,3}[.]?[0-9]?)%\s*\)$/i, du = /^hsl(?:a)?\(\s*(\d{0,3}[.]?[0-9]+(?:deg)?)\s*(?:,)?\s*(\d{1,3}[.]?[0-9]?)%\s*(?:,)?\s*(\d{1,3}[.]?[0-9]?)%\s*(?:,|\/)\s*([-+]?\d*[.]?\d+[%]?)\s*\)$/i;
function fu(e) {
	if (typeof e != "string") throw new Ql(3);
	var t = ru(e);
	if (t.match(iu)) return {
		red: parseInt("" + t[1] + t[2], 16),
		green: parseInt("" + t[3] + t[4], 16),
		blue: parseInt("" + t[5] + t[6], 16)
	};
	if (t.match(au)) {
		var n = parseFloat((parseInt("" + t[7] + t[8], 16) / 255).toFixed(2));
		return {
			red: parseInt("" + t[1] + t[2], 16),
			green: parseInt("" + t[3] + t[4], 16),
			blue: parseInt("" + t[5] + t[6], 16),
			alpha: n
		};
	}
	if (t.match(ou)) return {
		red: parseInt("" + t[1] + t[1], 16),
		green: parseInt("" + t[2] + t[2], 16),
		blue: parseInt("" + t[3] + t[3], 16)
	};
	if (t.match(su)) {
		var r = parseFloat((parseInt("" + t[4] + t[4], 16) / 255).toFixed(2));
		return {
			red: parseInt("" + t[1] + t[1], 16),
			green: parseInt("" + t[2] + t[2], 16),
			blue: parseInt("" + t[3] + t[3], 16),
			alpha: r
		};
	}
	var i = cu.exec(t);
	if (i) return {
		red: parseInt("" + i[1], 10),
		green: parseInt("" + i[2], 10),
		blue: parseInt("" + i[3], 10)
	};
	var a = lu.exec(t.substring(0, 50));
	if (a) return {
		red: parseInt("" + a[1], 10),
		green: parseInt("" + a[2], 10),
		blue: parseInt("" + a[3], 10),
		alpha: parseFloat("" + a[4]) > 1 ? parseFloat("" + a[4]) / 100 : parseFloat("" + a[4])
	};
	var o = uu.exec(t);
	if (o) {
		var s = "rgb(" + tu(parseInt("" + o[1], 10), parseInt("" + o[2], 10) / 100, parseInt("" + o[3], 10) / 100) + ")", c = cu.exec(s);
		if (!c) throw new Ql(4, t, s);
		return {
			red: parseInt("" + c[1], 10),
			green: parseInt("" + c[2], 10),
			blue: parseInt("" + c[3], 10)
		};
	}
	var l = du.exec(t.substring(0, 50));
	if (l) {
		var u = "rgb(" + tu(parseInt("" + l[1], 10), parseInt("" + l[2], 10) / 100, parseInt("" + l[3], 10) / 100) + ")", d = cu.exec(u);
		if (!d) throw new Ql(4, t, u);
		return {
			red: parseInt("" + d[1], 10),
			green: parseInt("" + d[2], 10),
			blue: parseInt("" + d[3], 10),
			alpha: parseFloat("" + l[4]) > 1 ? parseFloat("" + l[4]) / 100 : parseFloat("" + l[4])
		};
	}
	throw new Ql(5);
}
function pu(e) {
	var t = e.red / 255, n = e.green / 255, r = e.blue / 255, i = Math.max(t, n, r), a = Math.min(t, n, r), o = (i + a) / 2;
	if (i === a) return e.alpha === void 0 ? {
		hue: 0,
		saturation: 0,
		lightness: o
	} : {
		hue: 0,
		saturation: 0,
		lightness: o,
		alpha: e.alpha
	};
	var s, c = i - a, l = o > .5 ? c / (2 - i - a) : c / (i + a);
	switch (i) {
		case t:
			s = (n - r) / c + (n < r ? 6 : 0);
			break;
		case n:
			s = (r - t) / c + 2;
			break;
		default: s = (t - n) / c + 4;
	}
	return s *= 60, e.alpha === void 0 ? {
		hue: s,
		saturation: l,
		lightness: o
	} : {
		hue: s,
		saturation: l,
		lightness: o,
		alpha: e.alpha
	};
}
function mu(e) {
	return pu(fu(e));
}
var hu = function(e) {
	return e.length === 7 && e[1] === e[2] && e[3] === e[4] && e[5] === e[6] ? "#" + e[1] + e[3] + e[5] : e;
};
function gu(e) {
	var t = e.toString(16);
	return t.length === 1 ? "0" + t : t;
}
function _u(e) {
	return gu(Math.round(e * 255));
}
function vu(e, t, n) {
	return hu("#" + _u(e) + _u(t) + _u(n));
}
function yu(e, t, n) {
	return tu(e, t, n, vu);
}
function bu(e, t, n) {
	if (typeof e == "number" && typeof t == "number" && typeof n == "number") return yu(e, t, n);
	if (typeof e == "object" && t === void 0 && n === void 0) return yu(e.hue, e.saturation, e.lightness);
	throw new Ql(1);
}
function xu(e, t, n, r) {
	if (typeof e == "number" && typeof t == "number" && typeof n == "number" && typeof r == "number") return r >= 1 ? yu(e, t, n) : "rgba(" + tu(e, t, n) + "," + r + ")";
	if (typeof e == "object" && t === void 0 && n === void 0 && r === void 0) return e.alpha >= 1 ? yu(e.hue, e.saturation, e.lightness) : "rgba(" + tu(e.hue, e.saturation, e.lightness) + "," + e.alpha + ")";
	throw new Ql(2);
}
function Su(e, t, n) {
	if (typeof e == "number" && typeof t == "number" && typeof n == "number") return hu("#" + gu(e) + gu(t) + gu(n));
	if (typeof e == "object" && t === void 0 && n === void 0) return hu("#" + gu(e.red) + gu(e.green) + gu(e.blue));
	throw new Ql(6);
}
function Cu(e, t, n, r) {
	if (typeof e == "string" && typeof t == "number") {
		var i = fu(e);
		return "rgba(" + i.red + "," + i.green + "," + i.blue + "," + t + ")";
	}
	if (typeof e == "number" && typeof t == "number" && typeof n == "number" && typeof r == "number") return r >= 1 ? Su(e, t, n) : "rgba(" + e + "," + t + "," + n + "," + r + ")";
	if (typeof e == "object" && t === void 0 && n === void 0 && r === void 0) return e.alpha >= 1 ? Su(e.red, e.green, e.blue) : "rgba(" + e.red + "," + e.green + "," + e.blue + "," + e.alpha + ")";
	throw new Ql(7);
}
var wu = function(e) {
	return typeof e.red == "number" && typeof e.green == "number" && typeof e.blue == "number" && (typeof e.alpha != "number" || e.alpha === void 0);
}, Tu = function(e) {
	return typeof e.red == "number" && typeof e.green == "number" && typeof e.blue == "number" && typeof e.alpha == "number";
}, Eu = function(e) {
	return typeof e.hue == "number" && typeof e.saturation == "number" && typeof e.lightness == "number" && (typeof e.alpha != "number" || e.alpha === void 0);
}, Du = function(e) {
	return typeof e.hue == "number" && typeof e.saturation == "number" && typeof e.lightness == "number" && typeof e.alpha == "number";
};
function Ou(e) {
	if (typeof e != "object") throw new Ql(8);
	if (Tu(e)) return Cu(e);
	if (wu(e)) return Su(e);
	if (Du(e)) return xu(e);
	if (Eu(e)) return bu(e);
	throw new Ql(8);
}
function ku(e, t, n) {
	return function() {
		var r = n.concat(Array.prototype.slice.call(arguments));
		return r.length >= t ? e.apply(this, r) : ku(e, t, r);
	};
}
function Au(e) {
	return ku(e, e.length, []);
}
function ju(e, t) {
	if (t === "transparent") return t;
	var n = mu(t);
	return Ou(Vl({}, n, { hue: n.hue + parseFloat(e) }));
}
Au(ju);
function Mu(e, t, n) {
	return Math.max(e, Math.min(t, n));
}
function Nu(e, t) {
	if (t === "transparent") return t;
	var n = mu(t);
	return Ou(Vl({}, n, { lightness: Mu(0, 1, n.lightness - parseFloat(e)) }));
}
Au(Nu);
function Pu(e, t) {
	if (t === "transparent") return t;
	var n = mu(t);
	return Ou(Vl({}, n, { saturation: Mu(0, 1, n.saturation - parseFloat(e)) }));
}
Au(Pu);
function Fu(e, t) {
	if (t === "transparent") return t;
	var n = mu(t);
	return Ou(Vl({}, n, { lightness: Mu(0, 1, n.lightness + parseFloat(e)) }));
}
Au(Fu);
function Iu(e, t, n) {
	if (t === "transparent") return n;
	if (n === "transparent") return t;
	if (e === 0) return n;
	var r = fu(t), i = Vl({}, r, { alpha: typeof r.alpha == "number" ? r.alpha : 1 }), a = fu(n), o = Vl({}, a, { alpha: typeof a.alpha == "number" ? a.alpha : 1 }), s = i.alpha - o.alpha, c = parseFloat(e) * 2 - 1, l = ((c * s === -1 ? c : c + s) / (1 + c * s) + 1) / 2, u = 1 - l;
	return Cu({
		red: Math.floor(i.red * l + o.red * u),
		green: Math.floor(i.green * l + o.green * u),
		blue: Math.floor(i.blue * l + o.blue * u),
		alpha: i.alpha * parseFloat(e) + o.alpha * (1 - parseFloat(e))
	});
}
var Lu = Au(Iu);
function Ru(e, t) {
	if (t === "transparent") return t;
	var n = fu(t), r = typeof n.alpha == "number" ? n.alpha : 1;
	return Cu(Vl({}, n, { alpha: Mu(0, 1, (r * 100 + parseFloat(e) * 100) / 100) }));
}
var zu = Au(Ru);
function Bu(e, t) {
	if (t === "transparent") return t;
	var n = mu(t);
	return Ou(Vl({}, n, { saturation: Mu(0, 1, n.saturation + parseFloat(e)) }));
}
Au(Bu);
function Vu(e, t) {
	return t === "transparent" ? t : Ou(Vl({}, mu(t), { hue: parseFloat(e) }));
}
Au(Vu);
function Hu(e, t) {
	return t === "transparent" ? t : Ou(Vl({}, mu(t), { lightness: parseFloat(e) }));
}
Au(Hu);
function Uu(e, t) {
	return t === "transparent" ? t : Ou(Vl({}, mu(t), { saturation: parseFloat(e) }));
}
Au(Uu);
function Wu(e, t) {
	return t === "transparent" ? t : Lu(parseFloat(e), "rgb(0, 0, 0)", t);
}
Au(Wu);
function Gu(e, t) {
	return t === "transparent" ? t : Lu(parseFloat(e), "rgb(255, 255, 255)", t);
}
Au(Gu);
function Ku(e, t) {
	if (t === "transparent") return t;
	var n = fu(t), r = typeof n.alpha == "number" ? n.alpha : 1;
	return Cu(Vl({}, n, { alpha: Mu(0, 1, (r * 100 - parseFloat(e) * 100).toFixed(2) / 100) }));
}
Au(Ku);
// node_modules/dompurify/dist/purify.es.mjs
function qu(e, t) {
	this.v = e, this.k = t;
}
function Ju(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Yu(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (Array.isArray(e) && (n == null || n === (typeof Symbol < "u" && [][Symbol.iterator]) || n === []["@@iterator"])) return e;
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Xu() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Zu(e, t) {
	return Yu(e, t) || Qu(e, t) || Xu();
}
function Qu(e, t) {
	if (e) {
		if (typeof e == "string") return Ju(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Ju(e, t) : void 0;
	}
}
function $u(e) {
	var t, n;
	function r(t, n) {
		try {
			var a = e[t](n), o = a.value, s = o instanceof qu;
			Promise.resolve(s ? o.v : o).then(function(n) {
				if (s) {
					var c = t === "return" && o.k ? t : "next";
					if (!o.k || n.done) return r(c, n);
					n = e[c](n).value;
				}
				i(!!a.done, n);
			}, function(e) {
				r("throw", e);
			});
		} catch (e) {
			i(2, e);
		}
	}
	function i(e, i) {
		e === 2 ? t.reject(i) : t.resolve({
			value: i,
			done: e
		}), (t = t.next) ? r(t.key, t.arg) : n = null;
	}
	this._invoke = function(e, i) {
		return new Promise(function(a, o) {
			var s = {
				key: e,
				arg: i,
				resolve: a,
				reject: o,
				next: null
			};
			n ? n = n.next = s : (t = n = s, r(e, i));
		});
	}, typeof e.return != "function" && (this.return = void 0);
}
$u.prototype[typeof Symbol == "function" && Symbol.asyncIterator || "@@asyncIterator"] = function() {
	return this;
}, $u.prototype.next = function(e) {
	return this._invoke("next", e);
}, $u.prototype.throw = function(e) {
	return this._invoke("throw", e);
}, $u.prototype.return = function(e) {
	return this._invoke("return", e);
};
var ed = Object.entries, td = Object.keys, nd = Object.setPrototypeOf, rd = Object.isFrozen, id = Object.getPrototypeOf, ad = Object.getOwnPropertyDescriptor, K = Object.freeze, q = Object.seal, od = Object.create, sd = typeof Reflect < "u" && Reflect, cd = sd.apply, ld = sd.construct;
K ||= function(e) {
	return e;
}, q ||= function(e) {
	return e;
}, cd ||= function(e, t) {
	var n = [...arguments].slice(2);
	return e.apply(t, n);
}, ld ||= function(e) {
	return new e(...[...arguments].slice(1));
};
var ud = Y(Array.prototype.forEach), dd = Y(Array.prototype.lastIndexOf), fd = Y(Array.prototype.pop), pd = Y(Array.prototype.push), md = Y(Array.prototype.slice), hd = Y(Array.prototype.splice), gd = Array.isArray, _d = Rd(Set), vd = Y(Set.prototype.add), yd = Y(Set.prototype.has), bd = Y(Set.prototype.delete), xd = Rd(Map), Sd = Y(Map.prototype.get), Cd = Y(Map.prototype.set), wd = Y(String.prototype.toLowerCase), Td = Y(String.prototype.toString), Ed = Y(String.prototype.match), Dd = Y(String.prototype.replace), Od = Y(String.prototype.indexOf), kd = Y(String.prototype.trim), Ad = Y(Number.prototype.toString), jd = Y(Boolean.prototype.toString), Md = typeof BigInt > "u" ? null : Y(BigInt.prototype.toString), Nd = typeof Symbol > "u" ? null : Y(Symbol.prototype.toString), Pd = Y(Object.prototype.hasOwnProperty), Fd = Y(Object.prototype.toString), Id = RegExp.prototype.test, J = function(e, t) {
	return e instanceof RegExp && (e.lastIndex = 0), cd(Id, e, [t]);
}, Ld = Rd(TypeError);
function Y(e) {
	return function(t) {
		var n = [...arguments].slice(1);
		return cd(e, t, n);
	};
}
function Rd(e) {
	return function() {
		return ld(e, [...arguments]);
	};
}
function X(e, t) {
	let n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : wd;
	if (nd && nd(e, null), !gd(t)) return e;
	let r = t.length;
	for (; r--;) {
		let i = t[r];
		if (typeof i == "string") {
			let e = n(i);
			e !== i && (rd(t) || (t[r] = e), i = e);
		}
		e[i] = !0;
	}
	return e;
}
function zd(e) {
	for (let t = 0; t < e.length; t++) Pd(e, t) || (e[t] = null);
	return e;
}
function Bd(e) {
	let t = od(null);
	for (let r of ed(e)) {
		var n = Zu(r, 2);
		let i = n[0], a = n[1];
		Pd(e, i) && (t[i] = gd(a) ? zd(a) : a && typeof a == "object" && a.constructor === Object ? Bd(a) : a);
	}
	return t;
}
function Vd(e) {
	let t = od(null), n = td(e), r = n.length;
	for (; r--;) t[n[r]] = e[n[r]];
	return t;
}
function Hd(e) {
	switch (typeof e) {
		case "string": return e;
		case "number": return Ad(e);
		case "boolean": return jd(e);
		case "bigint": return Md ? Md(e) : "0";
		case "symbol": return Nd ? Nd(e) : "Symbol()";
		case "undefined": return Fd(e);
		case "function":
		case "object": {
			if (e === null) return Fd(e);
			let t = e, n = Ud(t, "toString");
			if (typeof n == "function") {
				let e = n(t);
				return typeof e == "string" ? e : Fd(e);
			}
			return Fd(e);
		}
		default: return Fd(e);
	}
}
function Ud(e, t) {
	for (; e !== null;) {
		let n = ad(e, t);
		if (n) {
			if (n.get) return Y(n.get);
			if (typeof n.value == "function") return Y(n.value);
		}
		e = id(e);
	}
	function n() {
		return null;
	}
	return n;
}
function Wd(e, t) {
	for (; e !== null;) {
		let n = ad(e, t);
		if (n) return n.get ? Y(n.get) : null;
		e = id(e);
	}
	return null;
}
function Gd(e) {
	if (!e) return !1;
	try {
		return J(e, ""), !0;
	} catch {
		return !1;
	}
}
var Kd = K(/* @__PURE__ */ "a.abbr.acronym.address.area.article.aside.audio.b.bdi.bdo.big.blink.blockquote.body.br.button.canvas.caption.center.cite.code.col.colgroup.content.data.datalist.dd.decorator.del.details.dfn.dialog.dir.div.dl.dt.element.em.fieldset.figcaption.figure.font.footer.form.h1.h2.h3.h4.h5.h6.head.header.hgroup.hr.html.i.img.input.ins.kbd.label.legend.li.main.map.mark.marquee.menu.menuitem.meter.nav.nobr.ol.optgroup.option.output.p.picture.pre.progress.q.rp.rt.ruby.s.samp.search.section.select.shadow.slot.small.source.spacer.span.strike.strong.style.sub.summary.sup.table.tbody.td.template.textarea.tfoot.th.thead.time.tr.track.tt.u.ul.var.video.wbr".split(".")), qd = K(/* @__PURE__ */ "svg.a.altglyph.altglyphdef.altglyphitem.animatecolor.animatemotion.animatetransform.circle.clippath.defs.desc.ellipse.filter.font.g.glyph.glyphref.hkern.image.line.lineargradient.marker.mask.metadata.mpath.path.pattern.polygon.polyline.radialgradient.rect.stop.style.switch.symbol.text.textpath.title.tref.tspan.view.vkern".split(".")), Jd = K([
	"feBlend",
	"feColorMatrix",
	"feComponentTransfer",
	"feComposite",
	"feConvolveMatrix",
	"feDiffuseLighting",
	"feDisplacementMap",
	"feDistantLight",
	"feDropShadow",
	"feFlood",
	"feFuncA",
	"feFuncB",
	"feFuncG",
	"feFuncR",
	"feGaussianBlur",
	"feImage",
	"feMerge",
	"feMergeNode",
	"feMorphology",
	"feOffset",
	"fePointLight",
	"feSpecularLighting",
	"feSpotLight",
	"feTile",
	"feTurbulence"
]), Yd = K([
	"animate",
	"color-profile",
	"cursor",
	"discard",
	"font-face",
	"font-face-format",
	"font-face-name",
	"font-face-src",
	"font-face-uri",
	"foreignobject",
	"hatch",
	"hatchpath",
	"mesh",
	"meshgradient",
	"meshpatch",
	"meshrow",
	"missing-glyph",
	"script",
	"set",
	"solidcolor",
	"unknown",
	"use"
]), Xd = K(/* @__PURE__ */ "math.menclose.merror.mfenced.mfrac.mglyph.mi.mlabeledtr.mmultiscripts.mn.mo.mover.mpadded.mphantom.mroot.mrow.ms.mspace.msqrt.mstyle.msub.msup.msubsup.mtable.mtd.mtext.mtr.munder.munderover.mprescripts".split(".")), Zd = K([
	"maction",
	"maligngroup",
	"malignmark",
	"mlongdiv",
	"mscarries",
	"mscarry",
	"msgroup",
	"mstack",
	"msline",
	"msrow",
	"semantics",
	"annotation",
	"annotation-xml",
	"mprescripts",
	"none"
]), Qd = K(["#text"]), $d = K(/* @__PURE__ */ "accept.action.align.alt.autocapitalize.autocomplete.autopictureinpicture.autoplay.background.bgcolor.border.capture.cellpadding.cellspacing.checked.cite.class.clear.color.cols.colspan.command.commandfor.controls.controlslist.coords.crossorigin.datetime.decoding.default.dir.disabled.disablepictureinpicture.disableremoteplayback.download.draggable.enctype.enterkeyhint.exportparts.face.for.headers.height.hidden.high.href.hreflang.id.inert.inputmode.integrity.ismap.kind.label.lang.list.loading.loop.low.max.maxlength.media.method.min.minlength.multiple.muted.name.nonce.noshade.novalidate.nowrap.open.optimum.part.pattern.placeholder.playsinline.popover.popovertarget.popovertargetaction.poster.preload.pubdate.radiogroup.readonly.rel.required.rev.reversed.role.rows.rowspan.spellcheck.scope.selected.shape.size.sizes.slot.span.srclang.start.src.srcset.step.style.summary.tabindex.title.translate.type.usemap.valign.value.width.wrap.xmlns".split(".")), ef = K(/* @__PURE__ */ "accent-height.accumulate.additive.alignment-baseline.amplitude.ascent.attributename.attributetype.azimuth.basefrequency.baseline-shift.begin.bias.by.class.clip.clippathunits.clip-path.clip-rule.color.color-interpolation.color-interpolation-filters.color-profile.color-rendering.cx.cy.d.dx.dy.diffuseconstant.direction.display.divisor.dominant-baseline.dur.edgemode.elevation.end.exponent.fill.fill-opacity.fill-rule.filter.filterunits.flood-color.flood-opacity.font-family.font-size.font-size-adjust.font-stretch.font-style.font-variant.font-weight.fx.fy.g1.g2.glyph-name.glyphref.gradientunits.gradienttransform.height.href.id.image-rendering.in.in2.intercept.k.k1.k2.k3.k4.kerning.keypoints.keysplines.keytimes.lang.lengthadjust.letter-spacing.kernelmatrix.kernelunitlength.lighting-color.local.marker-end.marker-mid.marker-start.markerheight.markerunits.markerwidth.maskcontentunits.maskunits.max.mask.mask-type.media.method.mode.min.name.numoctaves.offset.operator.opacity.order.orient.orientation.origin.overflow.paint-order.path.pathlength.patterncontentunits.patterntransform.patternunits.pointer-events.points.preservealpha.preserveaspectratio.primitiveunits.r.rx.ry.radius.refx.refy.repeatcount.repeatdur.restart.result.rotate.scale.seed.shape-rendering.slope.specularconstant.specularexponent.spreadmethod.startoffset.stddeviation.stitchtiles.stop-color.stop-opacity.stroke-dasharray.stroke-dashoffset.stroke-linecap.stroke-linejoin.stroke-miterlimit.stroke-opacity.stroke.stroke-width.style.surfacescale.systemlanguage.tabindex.tablevalues.targetx.targety.transform.transform-origin.text-anchor.text-decoration.text-orientation.text-rendering.textlength.type.u1.u2.unicode.values.vector-effect.viewbox.visibility.version.vert-adv-y.vert-origin-x.vert-origin-y.width.word-spacing.wrap.writing-mode.xchannelselector.ychannelselector.x.x1.x2.xmlns.y.y1.y2.z.zoomandpan".split(".")), tf = K(/* @__PURE__ */ "accent.accentunder.align.bevelled.close.columnalign.columnlines.columnspacing.columnspan.denomalign.depth.dir.display.displaystyle.encoding.fence.frame.height.href.id.largeop.length.linethickness.lquote.lspace.mathbackground.mathcolor.mathsize.mathvariant.maxsize.minsize.movablelimits.notation.numalign.open.rowalign.rowlines.rowspacing.rowspan.rspace.rquote.scriptlevel.scriptminsize.scriptsizemultiplier.selection.separator.separators.stretchy.subscriptshift.supscriptshift.symmetric.voffset.width.xmlns".split(".")), nf = K([
	"xlink:href",
	"xml:id",
	"xlink:title",
	"xml:space",
	"xmlns:xlink"
]), rf = q(/{{[\w\W]*|^[\w\W]*}}/g), af = q(/<%[\w\W]*|^[\w\W]*%>/g), of = q(/\${[\w\W]*/g), sf = q(/{{|}}|\${|<%|%>/), cf = q(/[^\t\n\f\r ]/), lf = q(/\u0000/g), uf = q(/^data-[\-\w.\u00B7-\uFFFF]+$/), df = q(/^aria-[\-\w]+$/), ff = q(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i), pf = q(/^(?:\w+script|data):/i), mf = q(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g), hf = q(/^html$/i), gf = q(/^[a-z][.\w]*(-[.\w]+)+$/i), _f = q(/<[/\w!]/g), vf = q(/<[/\w]/g), yf = q(/<[/\w]|^-?>|--!?>|<!-$/g), bf = q(/<\/no(script|embed|frames)/i), xf = q(/\/>/i), Sf = q(/((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i), Cf = q(/^[\r\n\t ]+/), Z = {
	element: 1,
	text: 3,
	processingInstruction: 7,
	comment: 8,
	document: 9,
	documentFragment: 11
}, wf = K(X({}, [
	"style",
	"script",
	"xmp",
	"iframe",
	"noembed",
	"noframes",
	"plaintext",
	"noscript"
])), Tf = K(X({}, ["textarea", "title"])), Ef = K(X({}, [
	"area",
	"base",
	"basefont",
	"bgsound",
	"br",
	"col",
	"embed",
	"frame",
	"hr",
	"img",
	"input",
	"keygen",
	"link",
	"meta",
	"param",
	"source",
	"track",
	"wbr"
])), Df = function() {
	return typeof window > "u" ? null : window;
}, Of = function(e, t) {
	if (typeof e != "object" || typeof e.createPolicy != "function") return null;
	let n = null, r = "data-tt-policy-suffix";
	t && t.hasAttribute(r) && (n = t.getAttribute(r));
	let i = "dompurify" + (n ? "#" + n : "");
	try {
		return e.createPolicy(i, {
			createHTML(e) {
				return e;
			},
			createScriptURL(e) {
				return e;
			}
		});
	} catch {
		return console.warn("TrustedTypes policy " + i + " could not be created."), null;
	}
}, kf = function() {
	return {
		afterSanitizeAttributes: [],
		afterSanitizeElements: [],
		afterSanitizeShadowDOM: [],
		beforeSanitizeAttributes: [],
		beforeSanitizeElements: [],
		beforeSanitizeShadowDOM: [],
		uponSanitizeAttribute: [],
		uponSanitizeElement: [],
		uponSanitizeShadowNode: []
	};
}, Af = function(e, t, n, r) {
	return Pd(e, t) && gd(e[t]) ? X(r.base ? Vd(r.base) : {}, e[t], r.transform) : n;
}, jf = function(e, t, n) {
	let r = Pd(e, t) ? e[t] : void 0;
	return r && typeof r == "object" ? Bd(r) : n;
};
function Mf() {
	let e = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : Df(), t = (e) => Mf(e);
	if (t.version = "3.5.1", t.removed = [], !e || !e.document || e.document.nodeType !== Z.document || !e.Element) return t.isSupported = !1, t;
	let n = e.document, r = n, i = r.currentScript, a = e.HTMLTemplateElement, o = e.Node, s = e.Element, c = e.NodeFilter, l = e.DOMParser, u = e.MutationObserver, d = e.trustedTypes, f = s.prototype, p = Ud(f, "remove"), m = Ud(f, "removeChild"), h = Ud(f, "removeAttributeNode"), g = Ud(f, "nextSibling"), _ = Ud(f, "childNodes"), v = Ud(f, "parentNode"), y = Ud(f, "shadowRoot"), b = Ud(f, "attributes"), x = o && o.prototype ? Ud(o.prototype, "nodeType") : null, S = o && o.prototype ? Ud(o.prototype, "nodeName") : null, C = o && o.prototype ? Ud(o.prototype, "ownerDocument") : null, w = function(e) {
		return x ? x(e) : e.nodeType;
	}, T = function(e) {
		return S ? S(e) : e.nodeName;
	}, E = Wd(f, "namespaceURI"), D = function(e) {
		return E ? E(e) : e.namespaceURI;
	}, O = function(e) {
		return w(e) === Z.element ? b(e) : null;
	};
	if (typeof a == "function") {
		let e = n.createElement("template");
		e.content && e.content.ownerDocument && (n = e.content.ownerDocument);
	}
	let k, ee = "", te, ne = !1, re = 0, ie = function() {
		if (re > 0) throw Ld("A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the \"DOMPurify and Trusted Types\" section of the README.");
	}, ae = function(e) {
		ie(), re++;
		try {
			return k.createHTML(e);
		} finally {
			re--;
		}
	}, oe = function(e) {
		return k && Ue ? ae(e) : e;
	}, se = function(e) {
		ie(), re++;
		try {
			return k.createScriptURL(e);
		} finally {
			re--;
		}
	}, ce = function() {
		return ne ||= (te = Of(d, i), !0), te;
	}, le = n, ue = le.implementation, de = le.createNodeIterator, fe = le.createDocumentFragment, pe = le.getElementsByTagName, me = r.importNode, A = kf();
	t.isSupported = typeof ed == "function" && typeof v == "function" && ue && ue.createHTMLDocument !== void 0;
	let he = rf, ge = af, _e = of, ve = uf, ye = df, be = pf, xe = mf, Se = gf, Ce = ff, j = null, we = X({}, [
		...Kd,
		...qd,
		...Jd,
		...Xd,
		...Qd
	]), M = null, Te = X({}, [
		...$d,
		...ef,
		...tf,
		...nf
	]), Ee = null, De = null, Oe = null, ke = Object.seal(od(null, {
		tagCheck: {
			writable: !0,
			configurable: !1,
			enumerable: !0,
			value: null
		},
		attributeCheck: {
			writable: !0,
			configurable: !1,
			enumerable: !0,
			value: null
		}
	})), Ae = !0, je = !0, Me = !1, Ne = !0, Pe = !1, Fe = !0, Ie = !1, Le = !1, Re = null, ze = null, Be = !1, Ve = !1, He = !1, Ue = !1, We = !0, Ge = !1, Ke = "user-content-", qe = !0, Je = !1, Ye = null, Xe = null, Ze = !1, Qe = null, $e = X({}, /* @__PURE__ */ "annotation-xml.audio.colgroup.desc.foreignobject.head.iframe.math.mi.mn.mo.ms.mtext.noembed.noframes.noscript.plaintext.script.selectedcontent.style.svg.template.thead.title.video.xmp".split(".")), et = null, tt = X({}, [
		"audio",
		"video",
		"img",
		"source",
		"image",
		"track"
	]), nt = null, rt = X({}, [
		"alt",
		"class",
		"for",
		"id",
		"label",
		"name",
		"pattern",
		"placeholder",
		"role",
		"summary",
		"title",
		"value",
		"style",
		"xmlns"
	]), it = "http://www.w3.org/1998/Math/MathML", at = "http://www.w3.org/2000/svg", ot = "http://www.w3.org/1999/xhtml", st = ot, ct = !1, lt = null, ut = X({}, [
		it,
		at,
		ot
	], Td), dt = K(X({}, [
		"mi",
		"mo",
		"mn",
		"ms",
		"mtext"
	])), ft = null, pt = K(X({}, ["annotation-xml"])), mt = null, ht = K(od(null)), gt = X({}, [
		"title",
		"style",
		"font",
		"a",
		"script"
	]), _t = null, vt = ["application/xhtml+xml", "text/html"], N = null, yt = null, bt = null, xt = n.createElement("form"), St = function(e) {
		return e instanceof RegExp || e instanceof Function;
	}, Ct = function() {
		let e = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
		e && typeof e == "object" || (e = {}), e = Bd(e), _t = vt.indexOf(e.PARSER_MEDIA_TYPE) === -1 ? "text/html" : e.PARSER_MEDIA_TYPE, N = _t === "application/xhtml+xml" ? Td : wd, j = Af(e, "ALLOWED_TAGS", we, { transform: N }), M = Af(e, "ALLOWED_ATTR", Te, { transform: N }), lt = Af(e, "ALLOWED_NAMESPACES", ut, { transform: Td }), nt = Af(e, "ADD_URI_SAFE_ATTR", rt, {
			transform: N,
			base: rt
		}), et = Af(e, "ADD_DATA_URI_TAGS", tt, {
			transform: N,
			base: tt
		}), Qe = Af(e, "FORBID_CONTENTS", $e, { transform: N }), De = Af(e, "FORBID_TAGS", od(null), { transform: N }), Oe = Af(e, "FORBID_ATTR", od(null), { transform: N }), Ze = Pd(e, "USE_PROFILES") ? e.USE_PROFILES && typeof e.USE_PROFILES == "object" ? Bd(e.USE_PROFILES) : e.USE_PROFILES : !1, Ae = e.ALLOW_ARIA_ATTR !== !1, je = e.ALLOW_DATA_ATTR !== !1, Me = e.ALLOW_UNKNOWN_PROTOCOLS || !1, Ne = e.ALLOW_SELF_CLOSE_IN_ATTR !== !1, Pe = e.SAFE_FOR_TEMPLATES || !1, Fe = e.SAFE_FOR_XML !== !1, Ie = e.WHOLE_DOCUMENT || !1, Ve = e.RETURN_DOM || !1, He = e.RETURN_DOM_FRAGMENT || !1, Ue = e.RETURN_TRUSTED_TYPE || !1, Be = e.FORCE_BODY || !1, We = e.SANITIZE_DOM !== !1, Ge = e.SANITIZE_NAMED_PROPS || !1, qe = e.KEEP_CONTENT !== !1, Je = e.IN_PLACE || !1, Ce = Gd(e.ALLOWED_URI_REGEXP) ? e.ALLOWED_URI_REGEXP : ff, st = typeof e.NAMESPACE == "string" ? e.NAMESPACE : ot, ft = jf(e, "MATHML_TEXT_INTEGRATION_POINTS", dt), mt = jf(e, "HTML_INTEGRATION_POINTS", pt);
		let t = jf(e, "CUSTOM_ELEMENT_HANDLING", ht);
		if (Ee = od(null), Pd(t, "tagNameCheck") && St(t.tagNameCheck) && (Ee.tagNameCheck = t.tagNameCheck), Pd(t, "attributeNameCheck") && St(t.attributeNameCheck) && (Ee.attributeNameCheck = t.attributeNameCheck), Pd(t, "allowCustomizedBuiltInElements") && typeof t.allowCustomizedBuiltInElements == "boolean" && (Ee.allowCustomizedBuiltInElements = t.allowCustomizedBuiltInElements), q(Ee), Pe && (je = !1), He && (Ve = !0), Ze && ((Pd(e, "ALLOWED_TAGS") || Pd(e, "ALLOWED_ATTR")) && typeof console < "u" && typeof console.warn == "function" && console.warn("DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together."), j = X({}, Qd), M = od(null), Ze.html === !0 && (X(j, Kd), X(M, $d)), Ze.svg === !0 && (X(j, qd), X(M, ef), X(M, nf)), Ze.svgFilters === !0 && (X(j, Jd), X(M, ef), X(M, nf)), Ze.mathMl === !0 && (X(j, Xd), X(M, tf), X(M, nf))), ke.tagCheck = null, ke.attributeCheck = null, Pd(e, "ADD_TAGS") && (typeof e.ADD_TAGS == "function" ? ke.tagCheck = e.ADD_TAGS : gd(e.ADD_TAGS) && (j === we && (j = Vd(j)), X(j, e.ADD_TAGS, N))), Pd(e, "ADD_ATTR") && (typeof e.ADD_ATTR == "function" ? ke.attributeCheck = e.ADD_ATTR : gd(e.ADD_ATTR) && (M === Te && (M = Vd(M)), X(M, e.ADD_ATTR, N))), Pd(e, "ADD_FORBID_CONTENTS") && gd(e.ADD_FORBID_CONTENTS) && (Qe === $e && (Qe = Vd(Qe)), X(Qe, e.ADD_FORBID_CONTENTS, N)), qe && (j["#text"] = !0), Ie && X(j, [
			"html",
			"head",
			"body"
		]), j.table && (j.tbody = !0, delete De.tbody), e.TRUSTED_TYPES_POLICY) {
			if (typeof e.TRUSTED_TYPES_POLICY.createHTML != "function") throw Ld("TRUSTED_TYPES_POLICY configuration option must provide a \"createHTML\" hook.");
			if (typeof e.TRUSTED_TYPES_POLICY.createScriptURL != "function") throw Ld("TRUSTED_TYPES_POLICY configuration option must provide a \"createScriptURL\" hook.");
			let t = k;
			k = e.TRUSTED_TYPES_POLICY;
			try {
				ee = ae("");
			} catch (e) {
				throw k = t, e;
			}
		} else e.TRUSTED_TYPES_POLICY === null ? (k = void 0, ee = "") : (k === void 0 && (k = ce()), k && typeof ee == "string" && (ee = ae("")));
		yt = K(e);
	}, wt = X({}, [
		...qd,
		...Jd,
		...Yd
	]), Tt = X({}, [...Xd, ...Zd]), Et = function(e, t, n) {
		return t === ot ? e === "svg" : t === it ? e === "svg" && (n === "annotation-xml" || ft[n]) : !!wt[e];
	}, Dt = function(e, t, n) {
		return t === ot ? e === "math" : t === at ? e === "math" && mt[n] : !!Tt[e];
	}, Ot = function(e, t, n) {
		return t === at && !mt[n] || t === it && !ft[n] ? !1 : !Tt[e] && (gt[e] || !wt[e]);
	}, kt = function(e) {
		let t = D(e), n = wd(T(e)), r = v(e), i = st, a = "template";
		return r && w(r) === Z.element && (i = D(r), a = wd(T(r))), lt[t] ? t === at ? Et(n, i, a) : t === it ? Dt(n, i, a) : t === ot ? Ot(n, i, a) : _t === "application/xhtml+xml" : !1;
	}, At = function(e) {
		pd(t.removed, { element: e }), P(e);
		try {
			v(e).removeChild(e);
		} catch {
			if (p(e), !v(e)) throw Ld("a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place");
		}
	}, jt = function(e, t, n) {
		try {
			h(e, t);
		} catch {
			try {
				e.removeAttribute(n);
			} catch {}
		}
	}, Mt = function(e) {
		It(e);
		let t = _(e);
		t && ud(md(t), (t) => {
			try {
				m(e, t);
			} catch {}
		}), w(e) === Z.element && Pt(e, !1);
	}, Nt = function(e, n, r) {
		if (!r) try {
			r = n.getAttributeNode(e);
		} catch {
			r = null;
		}
		if (pd(t.removed, {
			attribute: r || null,
			from: n
		}), r) jt(n, r, e);
		else try {
			n.removeAttribute(e);
		} catch {}
		if (e === "is") {
			if (Ve || He) try {
				At(n);
			} catch {}
			else try {
				n.setAttribute(e, "");
			} catch {}
		}
	}, Pt = function(e, t) {
		let n = b(e);
		if (n) for (let r = n.length - 1; r >= 0; --r) {
			let i = n[r], a = i && i.name;
			typeof a == "string" && !(t && M[N(a)]) && jt(e, i, a);
		}
	}, Ft = function(e, t) {
		let n = arguments.length > 2 && arguments[2] !== void 0 && arguments[2], r = [e];
		for (; r.length > 0;) {
			let e = r.pop();
			if (t(e) === !1) continue;
			if (n && w(e) === Z.element) {
				let t = y(e);
				tn(t) && r.push(t);
			}
			let i = _(e);
			if (i) for (let e = i.length - 1; e >= 0; --e) r.push(i[e]);
		}
	}, It = function(e) {
		Ft(e, (e) => {
			w(e) === Z.element && Pt(e, !0);
		});
	}, Lt = function(e) {
		let t = [];
		return Ft(e, (e) => {
			t.push(e);
		}, !0), t;
	}, Rt = function(e) {
		let t = null;
		return u && ud(e, (e) => {
			w(e) === Z.element && N(T(e)) === "selectedcontent" && (t ||= new u(() => void 0), t.observe(e, { childList: !0 }));
		}), t;
	}, zt = function(e) {
		ud(e.takeRecords(), (e) => {
			ud(e.addedNodes, It), ud(e.removedNodes, It);
		}), e.disconnect();
	}, Bt = function(e, t) {
		let n = _d();
		ud(Lt(e), (e) => {
			w(e) === Z.element && vd(n, e);
		}), ud(t, (e) => {
			w(e) === Z.element && !yd(n, e) && Pt(e, !0);
		});
	}, Vt = function(e, n) {
		let r = !1;
		return ud(t.removed, (t) => {
			t.element && (r ||= t.element === e, It(t.element));
		}), Bt(e, n), r;
	}, Ht = function(e, t) {
		Mt(e), Vt(e, t);
	}, Ut = function(e, t) {
		let n = Ye, r = null, i = () => (r || (r = _d(), ud(t, (e) => {
			vd(r, e);
		})), r);
		for (let t = 0;; t++) {
			let r = Lt(e), a = [e], o = !1;
			if (ud(r, (e) => {
				w(e) === Z.documentFragment ? pd(a, e) : !o && !yd(n, e) && (o = yd(i(), e));
			}), !o) return;
			if (t >= 8) throw Ld("the tree kept changing during in-place sanitization; refusing to return it");
			ud(a, (t, n) => {
				Wt(t, n > 0, e, i());
			});
		}
	}, Wt = function(e, t, n, r) {
		let i = Jt(e), a;
		for (; a = i.nextNode();) yd(r, a) && !yd(Ye, a) && (t && rn(A.uponSanitizeShadowNode, a, null), vn(a, n));
	}, Gt = function(e) {
		if (!Ye) return;
		vd(Ye, e);
		let t = Sd(Xe, e);
		if (t !== void 0) {
			if (t >= 8) throw Ld("the tree kept changing during in-place sanitization; refusing to return it");
			Cd(Xe, e, t + 1);
		}
	}, P = function(e) {
		Ye && (bd(Ye, e), Sd(Xe, e) === void 0 && Cd(Xe, e, 0));
	}, F = function(e, t) {
		return Fe ? e === "patchsrc" || e === "for" && t !== "label" && t !== "output" : !1;
	}, Kt = function(e) {
		Fe && Ft(e, (e) => {
			let t = w(e);
			if (t === Z.processingInstruction || t === Z.comment && J(vf, e.data)) {
				try {
					p(e);
				} catch {}
				return !1;
			}
			if (t === Z.element) {
				let t = e, n = N(T(e));
				try {
					t.hasAttribute && t.hasAttribute("patchsrc") && t.removeAttribute("patchsrc"), t.hasAttribute && t.hasAttribute("for") && F("for", n) && t.removeAttribute("for");
				} catch {}
			}
			return !0;
		});
	}, qt = function(e) {
		let t = null, r = null;
		if (Be) e = "<remove></remove>" + e;
		else {
			let t = Ed(e, Cf);
			r = t && t[0];
		}
		_t === "application/xhtml+xml" && st === ot && (e = "<html xmlns=\"http://www.w3.org/1999/xhtml\"><head></head><body>" + e + "</body></html>");
		let i = k ? ae(e) : e;
		if (st === ot) try {
			t = new l().parseFromString(i, _t);
		} catch {}
		if (!t || !t.documentElement) {
			t = ue.createDocument(st, "template", null);
			try {
				t.documentElement.innerHTML = ct ? ee : i;
			} catch {}
		}
		let a = t.body || t.documentElement;
		return e && r && a.insertBefore(n.createTextNode(r), a.childNodes[0] || null), st === ot ? pe.call(t, Ie ? "html" : "body")[0] : Ie ? t.documentElement : a;
	}, Jt = function(e) {
		let t = arguments.length > 1 && arguments[1] !== void 0 && arguments[1], n = C ? C(e) : e.ownerDocument;
		return de.call(n || e, e, (t ? 0 : c.SHOW_ELEMENT) | c.SHOW_COMMENT | c.SHOW_TEXT | c.SHOW_PROCESSING_INSTRUCTION | c.SHOW_CDATA_SECTION, null);
	}, Yt = function(e) {
		return e = Dd(e, he, " "), e = Dd(e, ge, " "), e = Dd(e, _e, " "), e;
	}, Xt = function(e) {
		$t(e);
		let t = e.querySelectorAll?.call(e, "template");
		t && ud(t, (e) => {
			tn(e.content) && Xt(e.content);
		});
	}, Zt = X({}, [
		"caption",
		"colgroup",
		"col",
		"thead",
		"tbody",
		"tfoot",
		"tr",
		"td",
		"th",
		"style",
		"script",
		"template"
	]), Qt = function(e) {
		if (_t === "application/xhtml+xml") return;
		let t = e.querySelectorAll?.call(e, "table,tbody,thead,tfoot,tr,colgroup");
		t && t.length !== 0 && ud(t, (t) => {
			ud(md(_(t)), (n) => {
				let r = w(n);
				if (!(r === Z.text ? J(cf, n.data) : r === Z.element && !Zt[wd(T(n))])) return;
				let i = t;
				for (; i && wd(T(i)) !== "table";) i = i === e ? null : v(i);
				let a = i && i !== e ? v(i) : null;
				if (a) try {
					a.insertBefore(n, i);
				} catch {}
			});
		});
	}, $t = function(e) {
		Qt(e), e.normalize();
		let t = Jt(e, !0), n = null, r = t.nextNode();
		for (; r;) {
			let e = r.data;
			if (J(lf, e) && (e = Dd(e, lf, ""), r.data = e), J(sf, e) && (e = Yt(e), r.data = e), e && w(r) === Z.text) {
				if (n) {
					let t = n.data;
					J(sf, t[t.length - 1] + e[0]) && (n.data = Yt(t + e[0]));
				}
				n = r;
			}
			r = t.nextNode();
		}
	}, I = function(e) {
		let t = S ? S(e) : null;
		return typeof t != "string" || N(t) !== "form" ? !1 : typeof e.nodeName != "string" || typeof e.textContent != "string" || typeof e.removeChild != "function" || e.attributes !== b(e) || typeof e.removeAttribute != "function" || typeof e.removeAttributeNode != "function" || typeof e.getAttributeNode != "function" || typeof e.setAttribute != "function" || typeof e.namespaceURI != "string" || typeof e.insertBefore != "function" || typeof e.hasChildNodes != "function" || e.nodeType !== x(e) || e.childNodes !== _(e);
	}, en = function(e) {
		if (!x || typeof e != "object" || !e) return null;
		try {
			let t = x(e);
			return typeof t == "number" ? t : null;
		} catch {
			return null;
		}
	}, tn = function(e) {
		return en(e) === Z.documentFragment;
	}, nn = function(e) {
		return en(e) !== null;
	};
	function rn(e, n, r) {
		e.length !== 0 && ud(e, (e) => {
			e.call(t, n, r, yt);
		});
	}
	let an = function(e, t) {
		let n = !!Ef[t], r = !!wf[t];
		return !n && !r && !Tf[t] || D(e) !== ot ? !1 : n ? e.hasChildNodes() : nn(e.firstElementChild) ? !0 : r && typeof e.textContent == "string" && J(_f, e.textContent);
	}, on = function(e, t, n, r) {
		return !!(Fe && n === Z.element && (t !== "body" || v(e) !== r) && e.hasChildNodes() && !nn(e.firstElementChild) && J(_f, e.textContent) && J(_f, e.innerHTML) || Fe && n === Z.element && an(e, t) || n === Z.processingInstruction || Fe && n === Z.comment && J(yf, e.data));
	}, sn = function(e, t) {
		return e instanceof RegExp ? J(e, t) : e instanceof Function && !!e(t, ...[...arguments].slice(2));
	}, cn = function(e, t, n) {
		if (!De[t] && mn(t) && sn(Ee.tagNameCheck, t)) return !1;
		if (qe && !Qe[t] && !Qe[wd(t)]) {
			let t = v(e), r = _(e);
			if (r && t && e !== n) {
				let n = r.length;
				for (let i = n - 1; i >= 0; --i) t.insertBefore(r[i], g(e));
			}
		}
		return At(e), !0;
	}, ln = function(e, t, n, r) {
		return e.length === 0 ? t : t === n || t === r ? Vd(t) : t;
	}, un = function(e, t) {
		return e === t || v(e) !== null ? !1 : (Je && It(e), P(e), !0);
	}, dn = function(e, n) {
		if (Gt(e), rn(A.beforeSanitizeElements, e, null), un(e, n)) return !0;
		if (I(e)) return At(e), !0;
		let r = N(T(e)), i = w(e);
		if (j = ln(A.uponSanitizeElement, j, we, Re), rn(A.uponSanitizeElement, e, {
			tagName: r,
			allowedTags: j
		}), un(e, n)) return !0;
		if (on(e, r, i, n)) return At(e), !0;
		if ((De[r] || !(ke.tagCheck instanceof Function && ke.tagCheck(r)) && !j[r]) && cn(e, r, n)) return !0;
		if (i === Z.element && !kt(e) || (r === "noscript" || r === "noembed" || r === "noframes") && J(bf, e.innerHTML)) return At(e), !0;
		if (Pe && i === Z.text) {
			let n = e.textContent, r = Yt(n);
			n !== r && (pd(t.removed, { element: e.cloneNode() }), e.textContent = r);
		}
		return rn(A.afterSanitizeElements, e, null), un(e, n);
	}, fn = function(e, t, r) {
		if (Oe[t] || F(t, e) || We && (t === "id" || t === "name") && (r in n || r in xt)) return !1;
		let i = M[t] || ke.attributeCheck instanceof Function && ke.attributeCheck(t, e);
		if (je && J(ve, t) || Ae && J(ye, t)) return !0;
		if (!i) return mn(e) && sn(Ee.tagNameCheck, e) && sn(Ee.attributeNameCheck, t, e) || t === "is" && Ee.allowCustomizedBuiltInElements && sn(Ee.tagNameCheck, r);
		if (nt[t]) return !0;
		let a = Dd(r, xe, "");
		return J(Ce, a) || (t === "src" || t === "xlink:href" || t === "href") && e !== "script" && Od(r, "data:") === 0 && et[e] || Me && !J(be, a) ? !0 : !r;
	}, pn = X({}, [
		"annotation-xml",
		"color-profile",
		"font-face",
		"font-face-format",
		"font-face-name",
		"font-face-src",
		"font-face-uri",
		"missing-glyph"
	]), mn = function(e) {
		return !pn[wd(e)] && J(Se, e);
	}, hn = function(e, t, n, r) {
		if (k && typeof d == "object" && typeof d.getAttributeType == "function" && !n) switch (d.getAttributeType(e, t)) {
			case "TrustedHTML": return ae(r);
			case "TrustedScriptURL": return se(r);
		}
		return r;
	}, gn = function(e, t, n, r) {
		try {
			return n ? e.setAttributeNS(n, t, r) : e.setAttribute(t, r), !I(e) || (At(e), !1);
		} catch {
			return Nt(t, e), !1;
		}
	}, L = function(e, t) {
		return Fe && J(Sf, t) ? !0 : wd(e) === "attributename" && Od(t, "href") !== -1;
	}, _n = function(e, n) {
		if (rn(A.beforeSanitizeAttributes, e, null), un(e, n)) return;
		let r = O(e);
		if (!r || I(e)) return;
		M = ln(A.uponSanitizeAttribute, M, Te, ze);
		let i = {
			attrName: "",
			attrValue: "",
			keepAttr: !0,
			allowedAttributes: M,
			forceKeepAttr: void 0
		}, a = r.length, o = N(T(e));
		for (; a--;) {
			let n = r[a];
			if (!n) continue;
			let s = n.name, c = n.namespaceURI, l = n.value, u = N(s), d = l, f = s === "value" ? d : kd(d), p = !1;
			i.attrName = u, i.attrValue = f, i.keepAttr = !0, i.forceKeepAttr = void 0, rn(A.uponSanitizeAttribute, e, i), f = i.attrValue, Ge && (u === "id" || u === "name") && Od(f, Ke) !== 0 && (Nt(s, e, n), f = Ke + f, p = !0), L(s, f) ? Nt(s, e, n) : i.forceKeepAttr || (i.keepAttr ? !Ne && J(xf, f) ? Nt(s, e, n) : (Pe && (f = Yt(f)), fn(o, u, f) ? (f = hn(o, u, c, f), f !== d && gn(e, s, c, f) && p && fd(t.removed)) : Nt(s, e, n)) : Nt(s, e, n));
		}
		rn(A.afterSanitizeAttributes, e, null), un(e, n);
	}, vn = function(e, t) {
		dn(e, t), _n(e, t), tn(e.content) && yn(e.content);
	}, yn = function(e) {
		let t = null, n = Jt(e);
		for (rn(A.beforeSanitizeShadowDOM, e, null); t = n.nextNode();) if (rn(A.uponSanitizeShadowNode, t, null), vn(t, e), w(t) === Z.element) {
			let e = y(t);
			tn(e) && (bn(e), yn(e));
		}
		Pe && $t(e), rn(A.afterSanitizeShadowDOM, e, null);
	}, bn = function(e) {
		let t = [{
			node: e,
			shadow: null
		}];
		for (; t.length > 0;) {
			let e = t.pop();
			if (e.shadow) {
				yn(e.shadow);
				continue;
			}
			let n = e.node, r = w(n) === Z.element, i = _(n);
			if (i) for (let e = i.length - 1; e >= 0; --e) t.push({
				node: i[e],
				shadow: null
			});
			if (r) {
				let e = S ? S(n) : null;
				if (typeof e == "string" && N(e) === "template") {
					let e = n.content;
					tn(e) && t.push({
						node: e,
						shadow: null
					});
				}
			}
			if (r) {
				let e = y(n);
				tn(e) && t.push({
					node: null,
					shadow: e
				}, {
					node: e,
					shadow: null
				});
			}
		}
	}, xn = function(e) {
		let n = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {}, i = null, a = null, o = null, s = null;
		if (ct = !e, ct && (e = "<!-->"), typeof e != "string" && !nn(e) && (e = Hd(e), typeof e != "string")) throw Ld("dirty is not a string, aborting");
		if (!t.isSupported) return e;
		Le ? (j = Re, M = ze) : Ct(n), bt = yt, t.removed = [];
		let c = Je && typeof e != "string" && nn(e), l = [], u = Ye, d = Xe;
		if (c) {
			Kt(e), l = Lt(e);
			let t = T(e);
			if (typeof t == "string") {
				let n = N(t);
				if (!j[n] || De[n]) throw Ht(e, l), Ld("root node is forbidden and cannot be sanitized in-place");
			}
			if (I(e)) throw Ht(e, l), Ld("root node is clobbered and cannot be sanitized in-place");
			Ye = _d(), Xe = xd();
		} else if (nn(e)) {
			i = qt("<!---->");
			let t = i.ownerDocument;
			a = t.importNode(e, !0);
			let n = a.nodeType === Z.element && D(a) === ot;
			n && t.body && a.nodeName === "BODY" ? (t.documentElement.replaceChild(a, t.body), i = a) : n && a.nodeName === "HTML" ? (t.replaceChild(a, t.documentElement), i = a) : i.appendChild(a), bn(i);
		} else {
			if (!Ve && !Pe && !Ie && e.indexOf("<") === -1) return oe(e);
			if (i = qt(e), !i) return Ve ? null : Ue ? ee : "";
		}
		i && Be && At(i.firstChild);
		let f = c ? e : i, p = null;
		try {
			c && (p = Rt(l), bn(e));
			let t = Jt(f);
			for (; o = t.nextNode();) vn(o, f);
			c && Ut(e, l);
		} catch (t) {
			throw c && Ht(e, l), t;
		} finally {
			p && zt(p), Ye = u, Xe = d;
		}
		if (c) {
			if (Vt(e, l)) throw Ld("a node selected for removal could not be safely returned; refusing to sanitize in place");
			return Pe && Xt(e), e;
		}
		if (Ve) {
			if (Pe && Xt(i), He) for (s = fe.call(i.ownerDocument); i.firstChild;) s.appendChild(i.firstChild);
			else s = i;
			return (M.shadowroot || M.shadowrootmode) && (s = me.call(r, s, !0)), s;
		}
		Pe && $t(i);
		let m = Ie ? i.outerHTML : i.innerHTML;
		return Ie && j["!doctype"] && i.ownerDocument && i.ownerDocument.doctype && i.ownerDocument.doctype.name && J(hf, i.ownerDocument.doctype.name) && (m = "<!DOCTYPE " + i.ownerDocument.doctype.name + ">\n" + m), oe(m);
	};
	return t.sanitize = function(e) {
		let n = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {}, r = bt, i = j, a = M, o = t.removed;
		bt = null;
		try {
			return xn(e, n);
		} finally {
			bt = r, r && (Le || Ct(r), j = i, M = a, t.removed = o);
		}
	}, t.setConfig = function() {
		let e = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
		Ct(e), Le = !0, Re = j, ze = M;
	}, t.clearConfig = function() {
		yt = null, Le = !1, Re = null, ze = null, k = te, ee = "";
	}, t.isValidAttribute = function(e, t, n) {
		yt || Ct({});
		let r = N(e), i = N(t);
		return typeof n == "string" && (L(t, n) || !Ne && J(xf, n)) ? !1 : fn(r, i, n);
	}, t.addHook = function(e, t) {
		typeof t == "function" && Pd(A, e) && pd(A[e], t);
	}, t.removeHook = function(e, t) {
		if (Pd(A, e)) {
			if (t !== void 0) {
				let n = dd(A[e], t);
				return n === -1 ? void 0 : hd(A[e], n, 1)[0];
			}
			return fd(A[e]);
		}
	}, t.removeHooks = function(e) {
		Pd(A, e) && (A[e] = []);
	}, t.removeAllHooks = function() {
		A = kf();
	}, t;
}
var Nf = Mf(), Q, Pf, Ff, If, Lf, Rf, zf, Bf, Vf, Hf, Uf, Wf = Symbol.for("pv"), Gf = {}, Kf = [], qf = /^m(i|n|o|s|text|space)$/, Jf = Array.isArray, Yf = Kf.slice, Xf = Object.assign;
function Zf(e) {
	e && e.parentNode && e.remove();
}
function Qf(e, t, n) {
	var r, i, a, o = Xf({}, e.props), s = arguments.length;
	for (a in t) a == "key" ? r = t[a] : a == "ref" && typeof e.type != "function" ? i = t[a] : o[a] = t[a];
	return s > 2 && (o.children = s > 3 ? Yf.call(arguments, 2) : n), $f(e.type, o, r === void 0 ? e.key : r, i === void 0 ? e.ref : i, null);
}
function $f(e, t, n, r, i) {
	var a = {
		type: e,
		props: t,
		key: n,
		ref: r,
		__k: null,
		__: null,
		__b: 0,
		__e: null,
		__c: null,
		constructor: Wf,
		__v: i || ++Pf,
		__i: -1,
		__u: 0
	};
	return !i && Q.vnode && Q.vnode(a), a;
}
function ep(e) {
	return e.children;
}
function tp(e, t) {
	this.props = e, this.context = t, this.__g = 0;
}
function np(e, t) {
	if (t != null) {
		for (var n; t < e.__k.length; t++) if ((n = e.__k[t]) && n.__e) return n.__e;
		if (typeof e.type != "function" || e.props.__P) return null;
	}
	return e.__ && np(e.__, e.__i + 1);
}
function rp(e) {
	(8 & e.__g || (e.__g |= 8, If.push(e), Rf++)) && Lf == Q.debounceRendering || ((Lf = Q.debounceRendering) || queueMicrotask)(ip);
}
function ip() {
	try {
		for (var e, t, n, r, i, a, o, s = 1; If.length;) if (Q.__k && Q.__k(), If.length > s && If.sort(zf), e = If.shift(), s = If.length, e && 8 & e.__g && (i = e.__P) && (r = (t = e.__v).__e, a = [], o = [], (n = Xf({ constructor: Wf }, t)).__v = t.__v + 1, Q.vnode && Q.vnode(n), fp(i, n, t, e.__n, i.namespaceURI, 32 & t.__u ? [r] : null, a, r || np(t), 32 & t.__u, o), n.__v = t.__v, n.__.__k[n.__i] = n, hp(a, n, o), t.__ = t.__e = null, n.__e != r)) for (; (n = n.__) && n.__c && !n.props.__P;) n.__e = null, n.__k.some(function(e) {
			return e && (n.__e = e.__e);
		});
	} finally {
		(Rf = If.length) && (Lf || queueMicrotask)(ip);
	}
}
function ap(e, t, n, r, i, a, o, s, c, l, u) {
	var d, f, p, m, h, g, _, v = r.__k || Kf;
	for (Jf(t) || (t = [t]), c = op(n, t, v, c, g = t.length), d = 0; d < g; d++) (p = n.__k[d]) != null && (f = ~p.__i && v[p.__i] || Gf, p.__i = d, _ = fp(e, p, f, i, a, o, s, c, l, u), m = p.__e, (f.ref != p.ref || 8 & f.__u) && (f.ref && _p(f.ref, null, p, f), p.ref && u.push(p.ref, p.__c || m, p)), h ||= m, !(4 & p.__u) || p.__v && c && c == f.__e && typeof p.type == "function" ? typeof p.type == "function" && _ !== void 0 ? c = _ : m && (c = m.nextSibling) : c = sp(p, c, e, !f.__v), f.__ && (f.__ = f.__e = null), p.__u &= -21);
	return n.__e = h, c;
}
function op(e, t, n, r, i) {
	var a, o, s, c, l, u, d, f, p, m = n.length, h = m, g = 0, _ = 0, v = e.__k = Array(i);
	for (a = 0; a < i; a++) (o = t[a]) != null && typeof o != "boolean" && typeof o != "function" ? (typeof o != "object" || o.constructor === String ? o = v[a] = $f(null, o) : Jf(o) ? o = v[a] = $f(ep, { children: o }) : o.constructor === Wf && o.__b ? o = v[a] = $f(o.type, o.props, o.key, o.ref, o.__v) : v[a] = o, c = a + g, o.__ = e, o.__b = e.__b + 1, s = null, ~(l = o.__i = cp(o, n, c, h)) && (h--, (s = n[l]) && (s.__u |= 2)), s && s.__v ? (o.__u |= 16, l == c - 1 ? g-- : l == c + 1 ? g++ : l != c && (l > c ? g-- : g++, _ = 1)) : (~l || (i > m ? g-- : i < m && g++), typeof o.type != "function" && (o.__u |= 4))) : v[a] = null;
	if (_) {
		for (u = [], d = [], a = 0; a < i; a++) if ((o = v[a]) && 16 & o.__u) {
			for (g = 0, f = u.length; g < f;) u[p = g + f >> 1] < o.__i ? g = p + 1 : f = p;
			u[g] = o.__i, d[a] = g + 1;
		}
		for (g = u.length; a--;) d[a] && (d[a] == g ? g-- : v[a].__u |= 4);
	}
	if (h) for (a = 0; a < m; a++) !(s = n[a]) || 2 & s.__u || (s.__e == r && (r = np(s)), vp(s, s));
	return r;
}
function sp(e, t, n, r) {
	var i, a, o, s, c;
	if (typeof e.type == "function") {
		if (e.props.__P) return t;
		if (i = e.__k) for (a = 0; a < i.length; a++) (o = i[a]) && (o.__ = e, t = sp(o, t, n, !1));
		return t;
	}
	for (t && !t.parentNode && (t = np(e)) && !t.parentNode && (t = null), s = e.__e, c = t; c && c.nodeType == 8;) c = c.nextSibling;
	for (s != c && (!r && n.moveBefore && s.parentNode ? n.moveBefore(s, t) : n.insertBefore(s, t || null)), t = s; (t &&= t.nextSibling) && t.nodeType == 8 && !t.data.startsWith("$s"););
	return t;
}
function cp(e, t, n, r) {
	var i, a = e.key, o = e.type, s = t[n], c = s && !(2 & s.__u);
	if (s === null && a == null || c && a == s.key && o == s.type) return n;
	if (r > +!!c) {
		for (i = n - 1; i >= 0; i--) if ((s = t[i]) && !(2 & s.__u) && a == s.key && o == s.type) return i;
		for (i = n + 1; i < t.length; i++) if ((s = t[i]) && !(2 & s.__u) && a == s.key && o == s.type) return i;
	}
	return -1;
}
function lp(e, t, n) {
	n ??= "", t[0] == "-" ? e.setProperty(t, n) : e[t] = n;
}
function up(e, t, n, r, i) {
	var a, o;
	if (t == "style") {
		if (typeof n == "string") e.style.cssText = n;
		else {
			if (typeof r == "string" && (e.style.cssText = r = ""), r) for (t in r) n && t in n || lp(e.style, t);
			if (n) for (t in n) r && n[t] === r[t] || lp(e.style, t, n[t]);
		}
	} else if (t[0] == "o" && t[1] == "n") typeof n != "function" && (n = null), (e.__e ||= {})[t] = n, n && typeof r == "function" || (o = Uf[t] || (Uf[t] = dp(t)), (e.__a ||= {})[t] = Hf, a = t != (t = t.replace(Vf, "$1")), (t = t.slice(2))[0] < "a" && (t = t.toLowerCase()), n ? e.addEventListener(t, o, a) : e.removeEventListener(t, o, a));
	else {
		if (i == "http://www.w3.org/2000/svg") t = t.replace(/xlink(H|:h)/, "h").replace(/sName$/, "s");
		else if (t != "width" && t != "height" && t != "href" && t != "list" && t != "form" && t != "tabIndex" && t != "download" && t != "rowSpan" && t != "colSpan" && t != "role" && t != "popover" && t in e) try {
			e[t] = n ?? "";
			return;
		} catch {}
		if (typeof n == "function") return;
		n == null || !1 === n && t[4] != "-" ? e.removeAttribute(t) : e.setAttribute(t, t == "popover" && n == 1 ? "" : n);
	}
}
function dp(e) {
	return function(t) {
		var n = this.__e;
		if (n) {
			if (n = n[e], t[Bf] == null) t[Bf] = Hf++;
			else if (t[Bf] < this.__a[e]) return;
			return n(Q.event ? Q.event(t) : t);
		}
	};
}
function fp(e, t, n, r, i, a, o, s, c, l) {
	var u, d, f, p, m, h, g, _, v, y, b, x, S, C, w, T, E, D, O = t.type;
	if (t.constructor !== Wf) return null;
	128 & n.__u && (c = 32 & n.__u, u = n.__c.__z) && (t.__u |= c, d = a = [], u.nodeType == 8 ? s = pp(u, a) : a.push(u), s = a[0] || s), (u = Q.__b) && u(t);
	e: if (typeof O == "function") {
		f = o.length;
		try {
			if (_ = t.props, v = (u = O.prototype) && u.render, y = (u = O.contextType) && r[u.__c], b = u ? y ? y.props.value : u.__ : r, (p = n.__c) ? (t.__c = p, 2 & p.__g && (p.__g |= 1)) : (v ? t.__c = p = new O(_, b) : (t.__c = p = new tp(_, b), p.constructor = O, p.render = yp), y && y.sub(p), p.state || (p.state = {}), p.__n = r, p.__g |= 8, p.__h = [], p.__k = []), v && (p.__s || (p.__s = p.state), O.getDerivedStateFromProps && (p.__s == p.state && (p.__s = Xf({}, p.__s)), Xf(p.__s, O.getDerivedStateFromProps(_, p.__s)))), m = p.props, h = p.state, p.__v = t, n.__c) {
				if (_ !== m && v && !O.getDerivedStateFromProps && p.componentWillReceiveProps && p.componentWillReceiveProps(_, b), t.__v == n.__v && !(8 & p.__g) || !(4 & p.__g) && p.shouldComponentUpdate && !1 === p.shouldComponentUpdate(_, p.__s, b)) {
					t.__v != n.__v && (p.props = _, p.state = p.__s, p.__g &= -9), t.__e = n.__e, t.__k = n.__k, t.__k.some(function(e) {
						e && (e.__ = t);
					}), Kf.push.apply(p.__h, p.__k), p.__k = [], p.__h.length && o.push(p), s = np(n);
					break e;
				}
				p.componentWillUpdate && p.componentWillUpdate(_, p.__s, b), v && p.componentDidUpdate && p.__h.push(function() {
					p.componentDidUpdate(m, h, g);
				});
			} else v && !O.getDerivedStateFromProps && p.componentWillMount && p.componentWillMount(), v && p.componentDidMount && p.__h.push(p.componentDidMount);
			p.context = b, p.props = _, p.__P = e, p.__g &= -5, x = Q.__r, S = v ? 1 : 25;
			do
				p.__g &= -9, x && x(t), u = p.render(p.props, p.state = p.__s, p.context);
			while (8 & p.__g && --S);
			v && (Kf.push.apply(p.__h, p.__k), p.__k = []), p.state = p.__s, p.getChildContext && (r = Xf({}, r, p.getChildContext())), v && n.__c && p.getSnapshotBeforeUpdate && (g = p.getSnapshotBeforeUpdate(m, h)), C = u && u.type === ep && u.key == null ? u.props.children : u, _.__P && (u = s, i = (e = _.__P).namespaceURI, c = a = null, n.props && n.props.__P != e && (n.__k.some(function(e) {
				e && vp(e, e);
			}), n.__k = null), s = n.__k && np(n, 0)), s = ap(e, C, t, n, r, i, a, o, s, c, l), _.__P && (t.__e = null, s = u), t.__u &= -161, d && d.some(Zf), p.__h.length && o.push(p), 1 & p.__g && (p.__g &= -4);
		} catch (e) {
			if (o.length = f, t.__v = null, c || a) {
				if (e && e.then) {
					if (t.__u |= 128 | c, a) {
						for (~(E = a.indexOf(s || void 0)) || (E = a.length); (D = a[E - 1]) && D.nodeType == 8;) E--;
						for (; E < a.length; E++) if (D = a[E]) {
							if (a[E] = null, w) {
								if (D == T) break;
							} else {
								if (D.nodeType != 8) break;
								D.data.startsWith("$s") && (T = pp(w = D));
							}
						}
					}
					if (!w) {
						for (; s && s.nodeType == 8 && s.nextSibling;) s = s.nextSibling;
						w = s;
					}
					(u = pp(w = t.__c.__z || (t.__c.__z = w))) ? (t.__e = w, s = u) : t.__e = s, s &&= s.nextSibling;
				} else a && a.some(Zf);
			} else t.__e = n.__e;
			t.__k ||= n.__k || [], t.__k.some(function(e) {
				e && (e.__ = t);
			}), e && e.then || mp(t), (u = n.__c) && u.__v != t && ((t.__c = u).__v = t), Q.__e(e, t, n);
		}
	} else s = t.__e = gp(n.__e, t, n, r, i, a, o, c, l, e);
	return (u = Q.diffed) && u(t), s;
}
function pp(e, t) {
	if (e && e.nodeType == 8 && e.data.startsWith("$s")) for (var n = 1; e = e.nextSibling;) {
		if (e.nodeType == 8) {
			if (e.data.startsWith("$s")) n++;
			else if (e.data.startsWith("/$s") && !--n) return e;
		}
		t && t.push(e);
	}
}
function mp(e) {
	e && (e.__c && (e.__c.__g |= 4), e.__k && e.__k.some(mp));
}
function hp(e, t, n) {
	for (var r = 0; r < n.length;) _p(n[r++], n[r++], n[r++]);
	Q.__c && Q.__c(t, e), e.some(function(t) {
		try {
			e = t.__h, t.__h = [], e.some(function(e) {
				e.call(t);
			});
		} catch (e) {
			Q.__e(e, t.__v);
		}
	});
}
function gp(e, t, n, r, i, a, o, s, c, l) {
	var u, d, f, p, m, h, g, _, v = n.props || Gf, y = t.props, b = t.type;
	if (b == "svg" ? i = "http://www.w3.org/2000/svg" : b == "math" ? i = "http://www.w3.org/1998/Math/MathML" : i ||= "http://www.w3.org/1999/xhtml", a) {
		for (u = 0; u < a.length; u++) if ((m = a[u]) && (b ? m.localName == b : m.nodeType == 3)) {
			e = m, a[u] = null;
			break;
		}
	}
	if (!e) {
		if (_ = l.ownerDocument || document, !b) return _.createTextNode(y);
		e = _.createElementNS(i, b, y.is ? y : l), s &&= (Q.__m && Q.__m(t, a), !1), a = null;
	}
	if (b) {
		if (l = b == "template" && e.content || e, a = b == "textarea" && y.defaultValue != null ? null : a && Yf.call(l.childNodes), !s && a) for (v = {}, u = 0; u < e.attributes.length; u++) v[(m = e.attributes[u]).name] = m.value;
		for (u in v) m = v[u], u == "dangerouslySetInnerHTML" ? f = m : u == "children" || u in y || u == "value" && "defaultValue" in y || u == "checked" && "defaultChecked" in y || up(e, u, null, m, i);
		for (u in y) m = y[u], u == "children" ? p = m : u == "dangerouslySetInnerHTML" ? d = m : u == "value" ? h = m : u == "checked" ? g = m : s && typeof m != "function" || v[u] === m || up(e, u, m, v[u], i);
		d ? (s || f && (d.__html == f.__html || d.__html == e.innerHTML) || (e.innerHTML = d.__html), t.__k = []) : (f && (e.textContent = ""), (b == "foreignObject" || i == "http://www.w3.org/1998/Math/MathML" && qf.test(b)) && (i = "http://www.w3.org/1999/xhtml"), ap(l, p, t, n, r, i, a, o, a ? a[0] : n.__k && np(n, 0), s, c), a && a.some(Zf)), s && b != "textarea" || (u = "value", b == "progress" && h == null ? e.removeAttribute(u) : h == null || h === e[u] && (b != "progress" || h) || up(e, u, h, v[u], i), u = "checked", g != null && g != e[u] && up(e, u, g, v[u], i));
	} else v === y || s && e.data == y || (e.data = y);
	return e;
}
function _p(e, t, n, r) {
	try {
		typeof e == "function" ? t ? t.__x = e(t) || 1 : (r &&= r.__c || r.__e) && (t = r.__x) && (r.__x = null, typeof t == "function" ? t() : e(null)) : e.current = t;
	} catch (e) {
		Q.__e(e, n);
	}
}
function vp(e, t, n) {
	var r, i, a, o;
	if (Q.unmount && Q.unmount(e), !(r = e.ref) || r.current && r.current != e.__e || _p(r, null, t, e), r = e.__c) {
		if (r.componentWillUnmount) try {
			r.componentWillUnmount();
		} catch (e) {
			Q.__e(e, t);
		}
		r.__P = r.__n = null;
	}
	if (r = e.__k) for (o = 0; o < r.length; o++) r[o] && vp(r[o], t, typeof e.type != "function" || n && !e.props.__P);
	n || ((r = e.__c) && (r = r.__z) && (i = pp(r, a = [])) && (r == e.__e && a.some(Zf), Zf(i), Zf(r)), Zf(e.__e)), e.__e = e.__c = e.__ = null;
}
function yp(e, t, n) {
	return this.constructor(e, n);
}
function bp(e, t) {
	var n, r, i, a;
	Q.__ && Q.__(e, t), t.nodeType == 9 && (t = t.documentElement), r = (n = e && 32 & e.__u) ? null : t.__k, t.__k = $f(ep, { children: [e] }), i = [], a = [], fp(t, t.__k, r || Gf, Gf, t.namespaceURI, r ? null : t.firstChild ? Yf.call(t.childNodes) : null, i, r ? r.__e : t.firstChild, n, a), hp(i, t.__k, a), t.__k.props.children = null;
}
Q = { __e: function(e, t, n, r) {
	for (var i, a, o; t = t.__;) if ((i = t.__c) && (t = i.__v) && !(1 & i.__g)) {
		i.__g |= 4;
		try {
			if ((o = (a = i.constructor) && a.getDerivedStateFromError) && i.setState(a.getDerivedStateFromError(e)), i.componentDidCatch && (i.componentDidCatch(e, r || {}), o = 1), o && 8 & i.__g) return void (i.__g |= 2);
		} catch (t) {
			e = t;
		}
	}
	throw Rf = 0, e;
} }, Pf = 0, Ff = function(e) {
	return e != null && e.constructor === Wf;
}, tp.prototype.setState = function(e, t) {
	var n = this.__s;
	n && n != this.state || (n = this.__s = Xf({}, this.state)), typeof e == "function" && (e = e(Xf({}, n), this.props)), e && (Xf(n, e), this.__v && (t && this.__k.push(t), rp(this)));
}, tp.prototype.forceUpdate = function(e) {
	this.__v && (this.__g |= 4, e && this.__h.push(e), rp(this));
}, tp.prototype.render = ep, If = [], Rf = 0, zf = function(e, t) {
	return e.__v.__b - t.__v.__b;
}, Bf = Symbol(), Vf = /(PointerCapture)$|Capture$/i, Hf = 0, Uf = {};
// node_modules/float-tooltip/dist/float-tooltip.mjs
var xp = (e) => {
	if (typeof e != "object") return e;
	let t = Qf(e);
	return t.props && (t.props = { ...t.props }, t?.props?.children && (t.props.children = Array.isArray(t.props.children) ? t.props.children.map(xp) : xp(t.props.children))), t;
}, Sp = (e) => Ff(Qf(e)), Cp = (e, t) => {
	delete t.__k, bp(xp(e), t);
};
function wp(e, t) {
	t === void 0 && (t = {});
	var n = t.insertAt;
	if (typeof document < "u") {
		var r = document.head || document.getElementsByTagName("head")[0], i = document.createElement("style");
		i.type = "text/css", n === "top" && r.firstChild ? r.insertBefore(i, r.firstChild) : r.appendChild(i), i.styleSheet ? i.styleSheet.cssText = e : i.appendChild(document.createTextNode(e));
	}
}
wp(".float-tooltip-kap {\n  position: absolute;\n  width: max-content; /* prevent shrinking near right edge */\n  max-width: max(50%, 150px);\n  padding: 3px 5px;\n  border-radius: 3px;\n  font: 12px sans-serif;\n  color: #eee;\n  background: rgba(0,0,0,0.6);\n  pointer-events: none;\n}\n");
var Tp = P({
	props: {
		content: { default: !1 },
		offsetX: { triggerUpdate: !1 },
		offsetY: { triggerUpdate: !1 }
	},
	methods: { positionFromEvent(e, t) {
		let n = e.container, r = Pe(t, n), i = n.offsetWidth, a = n.offsetHeight, o = [e.offsetX === null || e.offsetX === void 0 ? `-${r[0] / i * 100}%` : typeof e.offsetX == "number" ? `calc(-50% + ${e.offsetX}px)` : e.offsetX, e.offsetY === null || e.offsetY === void 0 ? a > 130 && a - r[1] < 100 ? "calc(-100% - 6px)" : "21px" : typeof e.offsetY == "number" ? e.offsetY < 0 ? `calc(-100% - ${Math.abs(e.offsetY)}px)` : `${e.offsetY}px` : e.offsetY];
		return e.tooltipEl.style("left", r[0] + "px").style("top", r[1] + "px").style("transform", `translate(${o.join(",")})`), this;
	} },
	init: function(e, t, { style: n = {} } = {}) {
		let r = !!e && typeof e == "object" && !!e.node && typeof e.node == "function", i = Fe(r ? e.node() : e);
		t.container = i.node(), i.style("position") === "static" && i.style("position", "relative"), t.tooltipEl = i.append("div").attr("class", "float-tooltip-kap"), Object.entries(n).forEach(([e, n]) => t.tooltipEl.style(e, n)), t.tooltipEl.style("left", "-10000px").style("display", "none");
		let a = `tooltip-${Math.round(Math.random() * 1e12)}`;
		t.mouseInside = !1, i.on(`mousemove.${a}`, (e) => {
			t.mouseInside = !0, this.positionFromEvent(e), t.content && t.tooltipEl.style("display", "inline");
		}), i.on(`mouseover.${a}`, () => {
			t.mouseInside = !0, t.content && t.tooltipEl.style("display", "inline");
		}), i.on(`mouseout.${a}`, () => {
			t.mouseInside = !1, t.tooltipEl.style("display", "none");
		});
	},
	update: function(e) {
		e.tooltipEl.style("display", e.content && e.mouseInside ? "inline" : "none"), e.content ? e.content instanceof HTMLElement ? (e.tooltipEl.text(""), e.tooltipEl.append(() => Nf.sanitize(e.content, { RETURN_DOM: !0 }))) : typeof e.content == "string" ? e.tooltipEl.html(Nf.sanitize(e.content)) : Sp(e.content) ? (e.tooltipEl.text(""), Cp(e.content, e.tooltipEl.node())) : (e.tooltipEl.style("display", "none"), console.warn("Tooltip content is invalid, skipping.", e.content, e.content.toString())) : e.tooltipEl.text("");
	}
});
// node_modules/three-render-objects/dist/three-render-objects.mjs
function Ep(e, t) {
	t === void 0 && (t = {});
	var n = t.insertAt;
	if (typeof document < "u") {
		var r = document.head || document.getElementsByTagName("head")[0], i = document.createElement("style");
		i.type = "text/css", n === "top" && r.firstChild ? r.insertBefore(i, r.firstChild) : r.appendChild(i), i.styleSheet ? i.styleSheet.cssText = e : i.appendChild(document.createTextNode(e));
	}
}
Ep(".scene-nav-info {\n  position: absolute;\n  bottom: 5px;\n  width: 100%;\n  text-align: center;\n  color: slategrey;\n  opacity: 0.7;\n  font-size: 10px;\n  font-family: sans-serif;\n  pointer-events: none;\n  user-select: none;\n}\n\n.scene-container canvas:focus {\n  outline: none;\n}");
var Dp = (e) => {
	e instanceof Array ? e.forEach(Dp) : (e.map && e.map.dispose(), e.dispose());
}, Op = (e) => {
	e.geometry && e.geometry.dispose(), e.material && Dp(e.material), e.texture && e.texture.dispose(), e.children && e.children.forEach(Op);
}, kp = (e) => {
	for (; e.children.length;) {
		let t = e.children[0];
		e.remove(t), Op(t);
	}
}, $ = window.THREE ? window.THREE : {
	WebGLRenderer: pe,
	Scene: ie,
	PerspectiveCamera: O,
	Raycaster: ne,
	SRGBColorSpace: re,
	TextureLoader: ce,
	Vector2: de,
	Vector3: fe,
	Box3: n,
	Color: c,
	Mesh: S,
	SphereGeometry: se,
	MeshBasicMaterial: C,
	BackSide: t,
	Timer: le
}, Ap = P({
	props: {
		width: {
			default: window.innerWidth,
			onChange(e, t, n) {
				isNaN(e) && (t.width = n);
			}
		},
		height: {
			default: window.innerHeight,
			onChange(e, t, n) {
				isNaN(e) && (t.height = n);
			}
		},
		viewOffset: { default: [0, 0] },
		backgroundColor: { default: "#000011" },
		backgroundImageUrl: {},
		onBackgroundImageLoaded: {},
		showNavInfo: { default: !0 },
		skyRadius: { default: 5e4 },
		objects: { default: [] },
		lights: { default: [] },
		enablePointerInteraction: {
			default: !0,
			onChange(e, t) {
				t.hoverObj = null, t.tooltip && t.tooltip.content(null);
			},
			triggerUpdate: !1
		},
		pointerRaycasterThrottleMs: {
			default: 50,
			triggerUpdate: !1
		},
		lineHoverPrecision: {
			default: 1,
			triggerUpdate: !1
		},
		pointsHoverPrecision: {
			default: 1,
			triggerUpdate: !1
		},
		hoverOrderComparator: { triggerUpdate: !1 },
		hoverFilter: {
			default: () => !0,
			triggerUpdate: !1
		},
		tooltipContent: { triggerUpdate: !1 },
		hoverDuringDrag: {
			default: !1,
			triggerUpdate: !1
		},
		clickAfterDrag: {
			default: !1,
			triggerUpdate: !1
		},
		onHover: {
			default: () => {},
			triggerUpdate: !1
		},
		onClick: {
			default: () => {},
			triggerUpdate: !1
		},
		onRightClick: { triggerUpdate: !1 }
	},
	methods: {
		tick: function(e) {
			if (e.initialised) {
				e.controls.enabled && e.controls.update?.(Math.min(1, e.timer.update().getDelta())), e.postProcessingComposer ? e.postProcessingComposer.render() : e.renderer.render(e.scene, e.camera), e.extraRenderers.forEach((t) => t.render(e.scene, e.camera));
				let t = +/* @__PURE__ */ new Date();
				if (e.enablePointerInteraction && t - e.lastRaycasterCheck >= e.pointerRaycasterThrottleMs) {
					e.lastRaycasterCheck = t;
					let n = null, r = null;
					if (e.hoverDuringDrag || !e.isPointerDragging) {
						let t = this.intersectingObjects(e.pointerPos.x, e.pointerPos.y);
						e.hoverOrderComparator && t.sort((t, n) => e.hoverOrderComparator(t.object, n.object, t, n));
						let i = t.find((t) => e.hoverFilter(t.object)) || null;
						n = i ? i.object : null, e.intersection = i || null, r = n?.isInstancedMesh ? e.intersection?.instanceId : null;
					}
					(n !== e.hoverObj || r !== e.hoverInstanceId) && (e.onHover(n, e.hoverObj, e.intersection), e.tooltip.content(n && B(e.tooltipContent)(n, e.intersection) || null), e.hoverObj = n, e.hoverInstanceId = r);
				}
				e.tweenGroup.update();
			}
			return this;
		},
		getPointerPos: function(e) {
			let { x: t, y: n } = e.pointerPos;
			return {
				x: t,
				y: n
			};
		},
		cameraPosition: function(e, t, n, r) {
			let i = e.camera;
			if (t && e.initialised) {
				let c = t, l = n || {
					x: 0,
					y: 0,
					z: 0
				};
				if (this._cancelCameraTweens(), !r) a(c), o(l);
				else {
					let t = Object.assign({}, i.position), n = s();
					e.tweenGroup.add(e.povPosTween = new Zt(t).to(c, r).easing(F.Quadratic.Out).onUpdate(a).onComplete(function() {
						e.povPosTween = void 0, e.tweenGroup.remove(this);
					}).start()), e.tweenGroup.add(e.povTgtTween = new Zt(n).to(l, r / 3).easing(F.Quadratic.Out).onUpdate(o).onComplete(function() {
						e.povTgtTween = void 0, e.tweenGroup.remove(this);
					}).start());
				}
				return this;
			}
			return Object.assign({}, i.position, { lookAt: s() });
			function a(e) {
				let { x: t, y: n, z: r } = e;
				t !== void 0 && (i.position.x = t), n !== void 0 && (i.position.y = n), r !== void 0 && (i.position.z = r);
			}
			function o(t) {
				let n = new $.Vector3(t.x, t.y, t.z);
				e.controls.enabled && e.controls.target ? e.controls.target = n : i.lookAt(n);
			}
			function s() {
				return Object.assign(new $.Vector3(0, 0, -1e3).applyQuaternion(i.quaternion).add(i.position));
			}
		},
		_cancelCameraTweens: function(e) {
			["povPosTween", "povTgtTween"].forEach((t) => {
				let n = e[t];
				n && (e[t] = void 0, n.remove());
			});
		},
		zoomToFit: function(e, t = 0, n = 10, r, i) {
			return this.fitToBbox(this.getBbox(r), t, n, i);
		},
		fitToBbox: function(e, t, n = 0, r = 10, i = !1) {
			let a = e.camera;
			if (t) {
				a.updateMatrixWorld();
				let o = new $.Vector3(), s = new $.Vector3(), c = new $.Vector3(), l = new $.Vector3();
				a.getWorldPosition(l), a.getWorldDirection(c), o.crossVectors(c, a.up).normalize(), s.crossVectors(o, c).normalize();
				let u = (1 - r * 2 / e.height) * a.fov / 2 * (Math.PI / 180), d = Math.atan(Math.tan(u) * a.aspect), f = new $.Vector3((t.x[0] + t.x[1]) / 2, (t.y[0] + t.y[1]) / 2, (t.z[0] + t.z[1]) / 2), p = i ? c.clone().multiplyScalar(l.distanceTo(f)).add(l) : f, m = Math.max(0, ...[
					new $.Vector3(t.x[0], t.y[0], t.z[0]),
					new $.Vector3(t.x[0], t.y[0], t.z[1]),
					new $.Vector3(t.x[0], t.y[1], t.z[0]),
					new $.Vector3(t.x[0], t.y[1], t.z[1]),
					new $.Vector3(t.x[1], t.y[0], t.z[0]),
					new $.Vector3(t.x[1], t.y[0], t.z[1]),
					new $.Vector3(t.x[1], t.y[1], t.z[0]),
					new $.Vector3(t.x[1], t.y[1], t.z[1])
				].map((e) => {
					let t = e.clone().sub(p);
					return Math.max(Math.abs(t.dot(s)) / Math.tan(u), Math.abs(t.dot(o)) / Math.tan(d)) - t.dot(c);
				})), h = c.clone().negate(), g = {
					x: p.x + h.x * m,
					y: p.y + h.y * m,
					z: p.z + h.z * m
				};
				this.cameraPosition(g, p, n);
			}
			return this;
		},
		getBbox: function(e, t = () => !0) {
			let n = new $.Box3(), r = e.objects.filter(t);
			return r.length ? (r.forEach((e) => n.expandByObject(e)), Object.assign(...[
				"x",
				"y",
				"z"
			].map((e) => ({ [e]: [n.min[e], n.max[e]] })))) : null;
		},
		getScreenCoords: function(e, t, n, r) {
			let i = new $.Vector3(t, n, r);
			return i.project(this.camera()), {
				x: (i.x + 1) * e.width / 2,
				y: -(i.y - 1) * e.height / 2
			};
		},
		getSceneCoords: function(e, t, n, r = 0) {
			let i = new $.Vector2(t / e.width * 2 - 1, -(n / e.height) * 2 + 1), a = new $.Raycaster();
			return a.setFromCamera(i, e.camera), Object.assign({}, a.ray.at(r, new $.Vector3()));
		},
		intersectingObjects: function(e, t, n) {
			let r = new $.Vector2(t / e.width * 2 - 1, -(n / e.height) * 2 + 1), i = new $.Raycaster();
			return i.params.Line.threshold = e.lineHoverPrecision, i.params.Points.threshold = e.pointsHoverPrecision, i.setFromCamera(r, e.camera), i.intersectObjects(e.objects, !0);
		},
		renderer: (e) => e.renderer,
		scene: (e) => e.scene,
		camera: (e) => e.camera,
		postProcessingComposer: (e) => e.postProcessingComposer,
		controls: (e) => e.controls,
		_destructor: function(e) {
			kp(e.scene), e.controls?.dispose(), e.renderer?.dispose(), e.postProcessingComposer?.dispose();
		}
	},
	stateInit: () => ({
		scene: new $.Scene(),
		camera: new $.PerspectiveCamera(),
		timer: new $.Timer(),
		tweenGroup: new qt(),
		lastRaycasterCheck: 0
	}),
	init(e, t, { controlType: n = "trackball", useWebGPU: r = !1, rendererConfig: i = {}, extraRenderers: a = [], waitForLoadComplete: o = !0 } = {}) {
		e.innerHTML = "", e.appendChild(t.container = document.createElement("div")), t.container.className = "scene-container", t.container.style.position = "relative", t.container.appendChild(t.navInfo = document.createElement("div")), t.navInfo.className = "scene-nav-info", t.navInfo.textContent = {
			orbit: "Left-click: rotate, Mouse-wheel/middle-click: zoom, Right-click: pan",
			trackball: "Left-click: rotate, Mouse-wheel/middle-click: zoom, Right-click: pan",
			arcball: "Left-click: rotate, Mouse-wheel/middle-click: zoom, Right-click: pan",
			fly: "WASD: move, R|F: up | down, Q|E: roll, up|down: pitch, left|right: yaw"
		}[n] || "", t.navInfo.style.display = t.showNavInfo ? null : "none", t.tooltip = new Tp(t.container), t.pointerPos = new $.Vector2(), t.pointerPos.x = -2, t.pointerPos.y = -2, ["pointermove", "pointerdown"].forEach((e) => t.container.addEventListener(e, (n) => {
			if (e === "pointerdown" && (t.isPointerPressed = !0), !t.isPointerDragging && n.type === "pointermove" && (n.pressure > 0 || t.isPointerPressed) && (n.pointerType === "mouse" || n.movementX === void 0 || [n.movementX, n.movementY].some((e) => Math.abs(e) > 1)) && (t.isPointerDragging = !0), t.enablePointerInteraction) {
				let e = r(t.container);
				t.pointerPos.x = n.pageX - e.left, t.pointerPos.y = n.pageY - e.top;
			}
			function r(e) {
				let t = e.getBoundingClientRect(), n = window.pageXOffset || document.documentElement.scrollLeft, r = window.pageYOffset || document.documentElement.scrollTop;
				return {
					top: t.top + r,
					left: t.left + n
				};
			}
		}, { passive: !0 })), t.container.addEventListener("pointerup", (e) => {
			t.isPointerPressed && (t.isPointerPressed = !1, t.isPointerDragging && (t.isPointerDragging = !1, !t.clickAfterDrag) || requestAnimationFrame(() => {
				e.button === 0 && t.onClick(t.hoverObj || null, e, t.intersection), e.button === 2 && t.onRightClick && t.onRightClick(t.hoverObj || null, e, t.intersection);
			}));
		}, {
			passive: !0,
			capture: !0
		}), t.container.addEventListener("contextmenu", (e) => {
			t.onRightClick && e.preventDefault();
		}), t.renderer = new (r ? ms : $.WebGLRenderer)(Object.assign({
			antialias: !0,
			alpha: !0
		}, i)), t.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio)), t.container.appendChild(t.renderer.domElement), t.extraRenderers = a, t.extraRenderers.forEach((e) => {
			e.domElement.style.position = "absolute", e.domElement.style.top = "0px", e.domElement.style.pointerEvents = "none", t.container.appendChild(e.domElement);
		}), t.postProcessingComposer = new Ke(t.renderer), t.postProcessingComposer.addPass(new qe(t.scene, t.camera)), t.controls = new (jp(n) ? n : {
			trackball: He,
			arcball: Ue,
			orbit: We,
			fly: Ge
		}[n])(t.camera, t.renderer.domElement), t.controls.addEventListener("start", this._cancelCameraTweens), n === "fly" && (t.controls.movementSpeed = 300, t.controls.rollSpeed = Math.PI / 6, t.controls.dragToLook = !0), (n === "trackball" || n === "arcball" || n === "orbit") && (t.controls.minDistance = .1, t.controls.maxDistance = t.skyRadius, t.controls.addEventListener("start", () => {
			t.controlsEngaged = !0;
		}), t.controls.addEventListener("change", () => {
			t.controlsEngaged && (t.controlsDragging = !0);
		}), t.controls.addEventListener("end", () => {
			t.controlsEngaged = !1, t.controlsDragging = !1;
		}), t.renderer.domElement.style.cursor = null), [
			t.renderer,
			t.postProcessingComposer,
			...t.extraRenderers
		].forEach((e) => e.setSize(t.width, t.height)), t.camera.aspect = t.width / t.height, t.camera.updateProjectionMatrix(), t.camera.position.z = 1e3, t.scene.add(t.skysphere = new $.Mesh()), t.skysphere.visible = !1, t.loadComplete = t.scene.visible = !o, window.scene = t.scene;
	},
	update(e, t) {
		if (e.width && e.height && (t.hasOwnProperty("width") || t.hasOwnProperty("height"))) {
			let t = e.width, n = e.height;
			e.container.style.width = `${t}px`, e.container.style.height = `${n}px`, [
				e.renderer,
				e.postProcessingComposer,
				...e.extraRenderers
			].forEach((e) => e.setSize(t, n)), e.camera.aspect = t / n;
			let r = e.viewOffset.slice(0, 2);
			r.some((e) => e) && e.camera.setViewOffset(t, n, ...r, t, n), e.camera.updateProjectionMatrix();
		}
		if (t.hasOwnProperty("viewOffset")) {
			let t = e.width, n = e.height, r = e.viewOffset.slice(0, 2);
			r.some((e) => e) ? e.camera.setViewOffset(t, n, ...r, t, n) : e.camera.clearViewOffset();
		}
		if (t.hasOwnProperty("skyRadius") && e.skyRadius && (e.controls.hasOwnProperty("maxDistance") && t.skyRadius && (e.controls.maxDistance = Math.min(e.controls.maxDistance, e.skyRadius)), e.camera.far = e.skyRadius * 2.5, e.camera.updateProjectionMatrix(), e.skysphere.geometry = new $.SphereGeometry(e.skyRadius)), t.hasOwnProperty("backgroundColor")) {
			let t = fu(e.backgroundColor).alpha;
			t === void 0 && (t = 1), e.renderer.setClearColor(new $.Color(zu(1, e.backgroundColor)), t);
		}
		t.hasOwnProperty("backgroundImageUrl") && (e.backgroundImageUrl ? new $.TextureLoader().load(e.backgroundImageUrl, (t) => {
			t.colorSpace = $.SRGBColorSpace, e.skysphere.material = new $.MeshBasicMaterial({
				map: t,
				side: $.BackSide
			}), e.skysphere.visible = !0, e.onBackgroundImageLoaded && setTimeout(e.onBackgroundImageLoaded), !e.loadComplete && n();
		}) : (e.skysphere.visible = !1, e.skysphere.material.map = null, !e.loadComplete && n())), t.hasOwnProperty("showNavInfo") && (e.navInfo.style.display = e.showNavInfo ? null : "none"), t.hasOwnProperty("lights") && ((t.lights || []).forEach((t) => e.scene.remove(t)), e.lights.forEach((t) => e.scene.add(t))), t.hasOwnProperty("objects") && ((t.objects || []).forEach((t) => e.scene.remove(t)), e.objects.forEach((t) => e.scene.add(t)));
		function n() {
			e.loadComplete = e.scene.visible = !0;
		}
	}
});
function jp(e) {
	return typeof e == "function" && Function.prototype.toString.call(e).startsWith("class");
}
// node_modules/globe.gl/dist/globe.gl.mjs
function Mp(e, t) {
	t === void 0 && (t = {});
	var n = t.insertAt;
	if (typeof document < "u") {
		var r = document.head || document.getElementsByTagName("head")[0], i = document.createElement("style");
		i.type = "text/css", n === "top" && r.firstChild ? r.insertBefore(i, r.firstChild) : r.appendChild(i), i.styleSheet ? i.styleSheet.cssText = e : i.appendChild(document.createTextNode(e));
	}
}
Mp(".scene-container .clickable {\n  cursor: pointer;\n}");
function Np(e, t) {
	let n = new t();
	return n._destructor && n._destructor(), {
		linkProp: function(t) {
			return {
				default: n[t](),
				onChange(n, r) {
					r[e][t](n);
				},
				triggerUpdate: !1
			};
		},
		linkMethod: function(t) {
			return function(n, ...r) {
				let i = n[e], a = i[t](...r);
				return a === i ? this : a;
			};
		}
	};
}
var Pp = {
	...window.THREE ? window.THREE : {
		AmbientLight: e,
		DirectionalLight: f,
		Vector2: de,
		REVISION: te
	},
	CSS2DRenderer: A
}, Fp = Np("globe", Bl), Ip = Object.assign(...(/* @__PURE__ */ "globeImageUrl.bumpImageUrl.globeTileEngineUrl.globeTileEngineMaxLevel.globeCurvatureResolution.showGlobe.showGraticules.showAtmosphere.atmosphereColor.atmosphereAltitude.onGlobeReady.pointsData.pointLat.pointLng.pointColor.pointAltitude.pointRadius.pointResolution.pointsMerge.pointsTransitionDuration.arcsData.arcStartLat.arcStartLng.arcStartAltitude.arcEndLat.arcEndLng.arcEndAltitude.arcColor.arcAltitude.arcAltitudeAutoScale.arcStroke.arcCurveResolution.arcCircularResolution.arcDashLength.arcDashGap.arcDashInitialGap.arcDashAnimateTime.arcsTransitionDuration.polygonsData.polygonGeoJsonGeometry.polygonCapColor.polygonCapMaterial.polygonSideColor.polygonSideMaterial.polygonStrokeColor.polygonAltitude.polygonCapCurvatureResolution.polygonsTransitionDuration.pathsData.pathPoints.pathPointLat.pathPointLng.pathPointAlt.pathResolution.pathColor.pathStroke.pathDashLength.pathDashGap.pathDashInitialGap.pathDashAnimateTime.pathTransitionDuration.heatmapsData.heatmapPoints.heatmapPointLat.heatmapPointLng.heatmapPointWeight.heatmapBandwidth.heatmapColorFn.heatmapColorSaturation.heatmapBaseAltitude.heatmapTopAltitude.heatmapsTransitionDuration.hexBinPointsData.hexBinPointLat.hexBinPointLng.hexBinPointWeight.hexBinResolution.hexMargin.hexTopCurvatureResolution.hexTopColor.hexSideColor.hexAltitude.hexBinMerge.hexTransitionDuration.hexPolygonsData.hexPolygonGeoJsonGeometry.hexPolygonColor.hexPolygonAltitude.hexPolygonResolution.hexPolygonMargin.hexPolygonUseDots.hexPolygonCurvatureResolution.hexPolygonDotResolution.hexPolygonsTransitionDuration.tilesData.tileLat.tileLng.tileAltitude.tileWidth.tileHeight.tileUseGlobeProjection.tileMaterial.tileCurvatureResolution.tilesTransitionDuration.particlesData.particlesList.particleLat.particleLng.particleAltitude.particlesSize.particlesSizeAttenuation.particlesColor.particlesTexture.ringsData.ringLat.ringLng.ringAltitude.ringColor.ringResolution.ringMaxRadius.ringPropagationSpeed.ringRepeatPeriod.labelsData.labelLat.labelLng.labelAltitude.labelRotation.labelText.labelSize.labelTypeFace.labelColor.labelResolution.labelIncludeDot.labelDotRadius.labelDotOrientation.labelsTransitionDuration.htmlElementsData.htmlLat.htmlLng.htmlAltitude.htmlElement.htmlElementVisibilityModifier.htmlTransitionDuration.objectsData.objectLat.objectLng.objectAltitude.objectRotation.objectFacesSurface.objectThreeObject.customLayerData.customThreeObject.customThreeObjectUpdate".split(".")).map((e) => ({ [e]: Fp.linkProp(e) }))), Lp = Object.assign(...[
	"globeMaterial",
	"globeTileEngineClearCache",
	"getGlobeRadius",
	"getCoords",
	"toGeoCoords"
].map((e) => ({ [e]: Fp.linkMethod(e) }))), Rp = Np("renderObjs", Ap), zp = Object.assign(...[
	"width",
	"height",
	"backgroundColor",
	"backgroundImageUrl",
	"enablePointerInteraction"
].map((e) => ({ [e]: Rp.linkProp(e) }))), Bp = Object.assign(...["lights", "postProcessingComposer"].map((e) => ({ [e]: Rp.linkMethod(e) }))), Vp = P({
	props: {
		onZoom: { triggerUpdate: !1 },
		onGlobeClick: { triggerUpdate: !1 },
		onGlobeRightClick: { triggerUpdate: !1 },
		pointLabel: {
			default: "name",
			triggerUpdate: !1
		},
		onPointClick: { triggerUpdate: !1 },
		onPointRightClick: { triggerUpdate: !1 },
		onPointHover: { triggerUpdate: !1 },
		arcLabel: {
			default: "name",
			triggerUpdate: !1
		},
		onArcClick: { triggerUpdate: !1 },
		onArcRightClick: { triggerUpdate: !1 },
		onArcHover: { triggerUpdate: !1 },
		polygonLabel: {
			default: "name",
			triggerUpdate: !1
		},
		onPolygonClick: { triggerUpdate: !1 },
		onPolygonRightClick: { triggerUpdate: !1 },
		onPolygonHover: { triggerUpdate: !1 },
		pathLabel: {
			default: "name",
			triggerUpdate: !1
		},
		onPathClick: { triggerUpdate: !1 },
		onPathRightClick: { triggerUpdate: !1 },
		onPathHover: { triggerUpdate: !1 },
		onHeatmapClick: { triggerUpdate: !1 },
		onHeatmapRightClick: { triggerUpdate: !1 },
		onHeatmapHover: { triggerUpdate: !1 },
		hexLabel: { triggerUpdate: !1 },
		onHexClick: { triggerUpdate: !1 },
		onHexRightClick: { triggerUpdate: !1 },
		onHexHover: { triggerUpdate: !1 },
		hexPolygonLabel: { triggerUpdate: !1 },
		onHexPolygonClick: { triggerUpdate: !1 },
		onHexPolygonRightClick: { triggerUpdate: !1 },
		onHexPolygonHover: { triggerUpdate: !1 },
		tileLabel: {
			default: "name",
			triggerUpdate: !1
		},
		onTileClick: { triggerUpdate: !1 },
		onTileRightClick: { triggerUpdate: !1 },
		onTileHover: { triggerUpdate: !1 },
		particleLabel: {
			default: "name",
			triggerUpdate: !1
		},
		onParticleClick: { triggerUpdate: !1 },
		onParticleRightClick: { triggerUpdate: !1 },
		onParticleHover: { triggerUpdate: !1 },
		labelLabel: { triggerUpdate: !1 },
		onLabelClick: { triggerUpdate: !1 },
		onLabelRightClick: { triggerUpdate: !1 },
		onLabelHover: { triggerUpdate: !1 },
		objectLabel: {
			default: "name",
			triggerUpdate: !1
		},
		onObjectClick: { triggerUpdate: !1 },
		onObjectRightClick: { triggerUpdate: !1 },
		onObjectHover: { triggerUpdate: !1 },
		customLayerLabel: {
			default: "name",
			triggerUpdate: !1
		},
		onCustomLayerClick: { triggerUpdate: !1 },
		onCustomLayerRightClick: { triggerUpdate: !1 },
		onCustomLayerHover: { triggerUpdate: !1 },
		pointerEventsFilter: {
			default: () => !0,
			triggerUpdate: !1
		},
		lineHoverPrecision: {
			default: .2,
			triggerUpdate: !1,
			onChange: (e, t) => {
				t.renderObjs.lineHoverPrecision(e), t.renderObjs.pointsHoverPrecision(e);
			}
		},
		showPointerCursor: {
			default: !0,
			triggerUpdate: !1
		},
		globeOffset: {
			default: [0, 0],
			triggerUpdate: !1,
			onChange: (e, t) => Array.isArray(e) && e.length === 2 && t.renderObjs.viewOffset(e.map((e) => -e))
		},
		...Ip,
		...zp
	},
	methods: {
		pauseAnimation: function(e) {
			return e.animationFrameRequestId !== null && (cancelAnimationFrame(e.animationFrameRequestId), e.animationFrameRequestId = null), e.globe?.pauseAnimation(), this;
		},
		resumeAnimation: function(e) {
			return e.animationFrameRequestId === null && this._animationCycle(), e.globe?.resumeAnimation(), this;
		},
		_animationCycle(e) {
			e.renderObjs.tick(), e.tweenGroup.update(), e.animationFrameRequestId = requestAnimationFrame(this._animationCycle);
		},
		pointOfView: function(e, t = {}, n = 0) {
			let r = i();
			if (t.lat === void 0 && t.lng === void 0 && t.altitude === void 0) return r;
			{
				let i = Object.assign({}, r, t);
				if ([
					"lat",
					"lng",
					"altitude"
				].forEach((e) => i[e] = +i[e]), e.povTween?.end(), !n) a(i);
				else {
					for (; r.lng - i.lng > 180;) r.lng -= 360;
					for (; r.lng - i.lng < -180;) r.lng += 360;
					e.tweenGroup.add(e.povTween = new Zt(r).to(i, n).easing(F.Cubic.InOut).onUpdate(a).onComplete(function() {
						e.povTween = void 0, e.tweenGroup.remove(this);
					}).start());
				}
				return this;
			}
			function i() {
				return e.globe.toGeoCoords(e.renderObjs.cameraPosition());
			}
			function a({ lat: t, lng: n, altitude: r }) {
				e.renderObjs.cameraPosition(e.globe.getCoords(t, n, r)), e.globe.setPointOfView(e.renderObjs.camera());
			}
		},
		getScreenCoords: (e, ...t) => {
			let n = e.globe.getCoords(...t);
			return e.renderObjs.getScreenCoords(n.x, n.y, n.z);
		},
		toGlobeCoords: (e, t, n) => {
			let r = e.renderObjs.intersectingObjects(t, n).find((e) => (e.object.__globeObjType || e.object.parent.__globeObjType) === "globe");
			if (!r) return null;
			let { lat: i, lng: a } = e.globe.toGeoCoords(r.point);
			return {
				lat: i,
				lng: a
			};
		},
		scene: (e) => e.renderObjs.scene(),
		camera: (e) => e.renderObjs.camera(),
		renderer: (e) => e.renderObjs.renderer(),
		controls: (e) => e.renderObjs.controls(),
		_destructor: function(e) {
			this.pauseAnimation(), this.pointsData([]), this.arcsData([]), this.polygonsData([]), this.pathsData([]), this.heatmapsData([]), this.hexBinPointsData([]), this.hexPolygonsData([]), this.tilesData([]), this.particlesData([]), this.labelsData([]), this.htmlElementsData([]), this.objectsData([]), this.customLayerData([]), e.globe._destructor(), e.renderObjs._destructor();
		},
		...Lp,
		...Bp
	},
	stateInit: ({ rendererConfig: e, waitForGlobeReady: t = !0, ...n }) => {
		let r = new Bl({
			waitForGlobeReady: t,
			...n
		});
		return {
			globe: r,
			renderObjs: Ap({
				controlType: "orbit",
				rendererConfig: e,
				waitForLoadComplete: t,
				extraRenderers: [new Pp.CSS2DRenderer()]
			}).skyRadius(r.getGlobeRadius() * 500).showNavInfo(!1).objects([r]).lights([new Pp.AmbientLight(0xcccccc, Math.PI), new Pp.DirectionalLight(0xffffff, .6 * Math.PI)]),
			tweenGroup: new qt()
		};
	},
	init: function(e, t) {
		e.innerHTML = "", e.appendChild(t.container = document.createElement("div")), t.container.style.position = "relative";
		let n = document.createElement("div");
		t.container.appendChild(n), t.renderObjs(n), t.globe.rendererSize(t.renderObjs.renderer().getSize(new Pp.Vector2())), this.pointOfView({ altitude: 2.5 });
		let r = t.globe.getGlobeRadius(), i = t.renderObjs.controls();
		t.renderObjs.camera().near = .05, i.minDistance = r + Math.max(.001, t.renderObjs.camera().near * 1.1), i.maxDistance = r * 100, i.enablePan = !1, i.enableDamping = !0, i.dampingFactor = .1, i.rotateSpeed = .3, i.zoomSpeed = .3, i.zoomToCursor = !0, i.addEventListener("change", () => {
			i.target.setScalar(0);
			let e = this.pointOfView();
			i.rotateSpeed = e.altitude * .3, i.zoomSpeed = Math.sqrt(e.altitude) * .5, t.globe.setPointOfView(t.renderObjs.camera()), t.onZoom && t.onZoom(e);
		});
		let a = (e) => {
			let t = e;
			for (; t && !t.hasOwnProperty("__globeObjType");) t = t.parent;
			return t;
		}, o = {
			point: (e) => e,
			arc: (e) => e,
			polygon: (e) => e.data,
			path: (e) => e,
			heatmap: (e) => e,
			hexbin: (e) => e,
			hexPolygon: (e) => e,
			tile: (e) => e,
			particles: (e, t) => !t || !t.hasOwnProperty("index") || e.length <= t.index ? e : e[t.index],
			label: (e) => e,
			object: (e) => e,
			custom: (e) => e
		};
		Pp.REVISION < 155 && (t.renderObjs.renderer().useLegacyLights = !1), t.renderObjs.hoverFilter((e) => {
			let n = a(e);
			if (!n) return !1;
			let r = n.__globeObjType;
			if (r !== "globe" && !o.hasOwnProperty(r)) return !1;
			let i = o.hasOwnProperty(r) && n.__data ? o[r](n.__data) : null;
			return ["points", "hexBinPoints"].some((e) => e === r) && Array.isArray(i) ? !1 : t.pointerEventsFilter(n, i);
		}).tooltipContent((e, n) => {
			let r = {
				point: t.pointLabel,
				arc: t.arcLabel,
				polygon: t.polygonLabel,
				path: t.pathLabel,
				hexbin: t.hexLabel,
				hexPolygon: t.hexPolygonLabel,
				tile: t.tileLabel,
				particles: t.particleLabel,
				label: t.labelLabel,
				object: t.objectLabel,
				custom: t.customLayerLabel
			}, i = a(e), s = i && i.__globeObjType;
			return i && s && r.hasOwnProperty(s) && o.hasOwnProperty(s) && B(r[s])(o[s](i.__data, n)) || "";
		}).onHover((e, n, r) => {
			let i = {
				point: t.onPointHover,
				arc: t.onArcHover,
				polygon: t.onPolygonHover,
				path: t.onPathHover,
				heatmap: t.onHeatmapHover,
				hexbin: t.onHexHover,
				hexPolygon: t.onHexPolygonHover,
				tile: t.onTileHover,
				particles: t.onParticleHover,
				label: t.onLabelHover,
				object: t.onObjectHover,
				custom: t.onCustomLayerHover
			}, s = {
				globe: t.onGlobeClick,
				point: t.onPointClick,
				arc: t.onArcClick,
				polygon: t.onPolygonClick,
				path: t.onPathClick,
				heatmap: t.onHeatmapClick,
				hexbin: t.onHexClick,
				hexPolygon: t.onHexPolygonClick,
				tile: t.onTileClick,
				particles: t.onParticleClick,
				label: t.onLabelClick,
				object: t.onObjectClick,
				custom: t.onCustomLayerClick
			}, c = a(e);
			if (c && !i.hasOwnProperty(c.__globeObjType) && (c = null), c !== t.hoverObj) {
				let e = t.hoverObj ? t.hoverObj.__globeObjType : null, n = t.hoverData, a = c ? c.__globeObjType : null, l = c?.__data ? o[a](c.__data, r) : null;
				e && e !== a && i[e] && i[e](null, n || null), a && i[a] && i[a](l, e === a ? n : null), t.renderObjs.renderer().domElement.classList[a && s[a] && B(t.showPointerCursor)(a, l) ? "add" : "remove"]("clickable"), t.hoverObj = c, t.hoverData = l;
			}
		}).onClick((e, n, r) => {
			if (!e) return;
			let i = {
				globe: t.onGlobeClick,
				point: t.onPointClick,
				arc: t.onArcClick,
				polygon: t.onPolygonClick,
				path: t.onPathClick,
				heatmap: t.onHeatmapClick,
				hexbin: t.onHexClick,
				hexPolygon: t.onHexPolygonClick,
				tile: t.onTileClick,
				particles: t.onParticleClick,
				label: t.onLabelClick,
				object: t.onObjectClick,
				custom: t.onCustomLayerClick
			}, s = a(e), c = s.__globeObjType;
			if (s && i.hasOwnProperty(c) && i[c]) {
				let e = [n], t = r?.isVector3 ? r : r?.point;
				if (c === "globe") {
					let { lat: n, lng: r } = this.toGeoCoords(t);
					e.unshift({
						lat: n,
						lng: r
					});
				} else e.push(this.toGeoCoords(t));
				o.hasOwnProperty(c) && e.unshift(o[c](s.__data, r)), i[c](...e);
			}
		}).onRightClick((e, n, r) => {
			if (!e) return;
			let i = {
				globe: t.onGlobeRightClick,
				point: t.onPointRightClick,
				arc: t.onArcRightClick,
				polygon: t.onPolygonRightClick,
				path: t.onPathRightClick,
				heatmap: t.onHeatmapRightClick,
				hexbin: t.onHexRightClick,
				hexPolygon: t.onHexPolygonRightClick,
				tile: t.onTileRightClick,
				particles: t.onParticleRightClick,
				label: t.onLabelRightClick,
				object: t.onObjectRightClick,
				custom: t.onCustomLayerRightClick
			}, s = a(e), c = s.__globeObjType;
			if (s && i.hasOwnProperty(c) && i[c]) {
				let e = [n], t = r?.isVector3 ? r : r?.point;
				if (c === "globe") {
					let { lat: n, lng: r } = this.toGeoCoords(t);
					e.unshift({
						lat: n,
						lng: r
					});
				} else e.push(this.toGeoCoords(t));
				o.hasOwnProperty(c) && e.unshift(o[c](s.__data, r)), i[c](...e);
			}
		}), this._animationCycle();
	}
});
export { Vp as default };
