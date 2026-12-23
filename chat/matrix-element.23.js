(window["matrixElement_jsonp"] = window["matrixElement_jsonp"] || []).push([[23],{

/***/ "5500":
/***/ (function(module, __webpack_exports__, __webpack_require__) {

"use strict";
// ESM COMPAT FLAG
__webpack_require__.r(__webpack_exports__);

// CONCATENATED MODULE: ./node_modules/cache-loader/dist/cjs.js?{"cacheDirectory":"node_modules/.cache/vue-loader","cacheIdentifier":"4b981a10-vue-loader-template"}!./node_modules/cache-loader/dist/cjs.js??ref--13-0!./node_modules/babel-loader/lib!./node_modules/vue-loader/lib/loaders/templateLoader.js??ref--6!./node_modules/cache-loader/dist/cjs.js??ref--1-0!./node_modules/vue-loader/lib??vue-loader-options!./src/views/publicPreview.vue?vue&type=template&id=29b74fe2
var render = function render() {
  var _vm = this,
    _c = _vm._self._c;
  return _c('div', {
    staticClass: "page chat"
  }, [_c('topheader', {
    staticClass: "topheader",
    scopedSlots: _vm._u([{
      key: "left",
      fn: function () {
        return [_c('backButton', {
          attrs: {
            "action": "chats"
          }
        })];
      },
      proxy: true
    }, {
      key: "info",
      fn: function () {
        return [_c('span', {
          staticClass: "nameline"
        }, [_vm._v(_vm._s(_vm.$t("caption.publicRoomTitle")))])];
      },
      proxy: true
    }])
  }), _c('maincontent', {
    scopedSlots: _vm._u([{
      key: "content",
      fn: function () {
        return [_vm.id ? _c('publicroom', {
          attrs: {
            "id": _vm.id
          }
        }) : _vm._e()];
      },
      proxy: true
    }])
  })], 1);
};
var staticRenderFns = [];

// CONCATENATED MODULE: ./src/views/publicPreview.vue?vue&type=template&id=29b74fe2

// EXTERNAL MODULE: ./node_modules/core-js/modules/es.array.push.js
var es_array_push = __webpack_require__("14d9");

// EXTERNAL MODULE: ./node_modules/vuex/dist/vuex.esm.js
var vuex_esm = __webpack_require__("2f62");

// EXTERNAL MODULE: ./src/components/assets/topheader/index.vue + 4 modules
var topheader = __webpack_require__("08da");

// EXTERNAL MODULE: ./src/components/chat/publicroom/index.vue + 4 modules
var publicroom = __webpack_require__("5719");

// CONCATENATED MODULE: ./node_modules/cache-loader/dist/cjs.js??ref--13-0!./node_modules/babel-loader/lib!./node_modules/cache-loader/dist/cjs.js??ref--1-0!./node_modules/vue-loader/lib??vue-loader-options!./src/views/publicPreview.vue?vue&type=script&lang=js




/* harmony default export */ var publicPreviewvue_type_script_lang_js = ({
  name: "publicPreview",
  data: function () {
    return {
      room: {}
    };
  },
  components: {
    topheader: topheader["a" /* default */],
    publicroom: publicroom["a" /* default */]
  },
  computed: Object(vuex_esm["d" /* mapState */])({
    active: state => state.active,
    pocketnet: state => state.pocketnet,
    minimized: state => state.minimized,
    id: function () {
      return this.$route.query.id;
    }
  }),
  methods: {
    joinRoom() {
      this.core.mtrx.client.joinRoom(this.room[0].room_id).then(r => {
        this.$router.push("/chat?id=" + this.room[0].room_id).catch(e => {});
      });
    }
  },
  destroyed() {
    this.$store.commit("blockactive", {
      value: false,
      item: "publicPreview"
    });
  },
  mounted() {
    this.$store.commit("active", true);
    this.$store.commit("blockactive", {
      value: true,
      item: "publicPreview"
    });
    this.$store.commit("JOINROOM", null);
  }
});
// CONCATENATED MODULE: ./src/views/publicPreview.vue?vue&type=script&lang=js
 /* harmony default export */ var views_publicPreviewvue_type_script_lang_js = (publicPreviewvue_type_script_lang_js); 
// EXTERNAL MODULE: ./node_modules/vue-loader/lib/runtime/componentNormalizer.js
var componentNormalizer = __webpack_require__("2877");

// CONCATENATED MODULE: ./src/views/publicPreview.vue





/* normalize component */

var component = Object(componentNormalizer["a" /* default */])(
  views_publicPreviewvue_type_script_lang_js,
  render,
  staticRenderFns,
  false,
  null,
  null,
  null
  ,true
)

/* harmony default export */ var publicPreview = __webpack_exports__["default"] = (component.exports);

/***/ }),

/***/ "5719":
/***/ (function(module, __webpack_exports__, __webpack_require__) {

"use strict";

// CONCATENATED MODULE: ./node_modules/cache-loader/dist/cjs.js?{"cacheDirectory":"node_modules/.cache/vue-loader","cacheIdentifier":"4b981a10-vue-loader-template"}!./node_modules/cache-loader/dist/cjs.js??ref--13-0!./node_modules/babel-loader/lib!./node_modules/vue-loader/lib/loaders/templateLoader.js??ref--6!./node_modules/cache-loader/dist/cjs.js??ref--1-0!./node_modules/vue-loader/lib??vue-loader-options!./src/components/chat/publicroom/index.vue?vue&type=template&id=e6499a3c&scoped=true
var render = function render() {
  var _vm = this,
    _c = _vm._self._c;
  return _c('div', {
    staticClass: "chatpublicroom"
  }, [_vm.ready ? _c('div', [_vm.room.length > 0 ? _c('div', {
    staticClass: "publicPreviewContent",
    class: {
      fallback: _vm.room[0].directoryFallback
    }
  }, [_vm._m(0), _c('div', {
    staticClass: "name"
  }, [_c('span', [_vm._v(_vm._s(_vm.room[0].name || "Public room"))])]), !_vm.room[0].name ? _c('div', {
    staticClass: "roomId"
  }, [_c('span', [_vm._v(_vm._s(_vm.room[0].room_id))])]) : _vm._e(), _vm.room[0].topic ? _c('div', {
    staticClass: "topic"
  }, [_c('span', [_vm._v(_vm._s(_vm.room[0].topic.replace(/_/g, " ")))])]) : _vm._e(), _vm.room[0].num_joined_members != null ? _c('div', {
    staticClass: "membersCount"
  }, [_c('i', {
    staticClass: "fas fa-users"
  }), _c('span', [_c('b', [_vm._v(_vm._s(_vm.room[0].num_joined_members))]), _vm._v(" Users in room")])]) : _vm._e(), _vm.room[0].directoryFallback ? _c('div', {
    staticClass: "topic"
  }, [_c('span', [_vm._v("Room details are unavailable. You can still try joining.")])]) : _vm._e(), _c('div', {
    staticClass: "actions"
  }, [_c('button', {
    staticClass: "button small rounded",
    attrs: {
      "disabled": _vm.joining
    },
    on: {
      "click": function ($event) {
        return _vm.joinRoom();
      }
    }
  }, [_vm._v(" " + _vm._s(_vm.$t("button.join")) + " ")])]), _vm.joinError ? _c('div', {
    staticClass: "topic"
  }, [_c('span', [_vm._v("Could not join this room.")])]) : _vm._e()]) : _c('div', {
    staticClass: "empty"
  }, [_vm._m(1)])]) : _c('div', [_c('div', {
    staticClass: "empty"
  }, [_c('linepreloader')], 1)])]);
};
var staticRenderFns = [function () {
  var _vm = this,
    _c = _vm._self._c;
  return _c('div', {
    staticClass: "roomIcon"
  }, [_c('i', {
    staticClass: "fas fa-users"
  })]);
}, function () {
  var _vm = this,
    _c = _vm._self._c;
  return _c('div', {
    staticClass: "caption"
  }, [_c('span', [_vm._v("Room not found")])]);
}];

// CONCATENATED MODULE: ./src/components/chat/publicroom/index.vue?vue&type=template&id=e6499a3c&scoped=true

// EXTERNAL MODULE: ./node_modules/@babel/runtime/helpers/esm/asyncToGenerator.js
var asyncToGenerator = __webpack_require__("1da1");

// EXTERNAL MODULE: ./node_modules/core-js/modules/es.array.push.js
var es_array_push = __webpack_require__("14d9");

// EXTERNAL MODULE: ./node_modules/vuex/dist/vuex.esm.js
var vuex_esm = __webpack_require__("2f62");

// EXTERNAL MODULE: ./src/components/assets/topheader/index.vue + 4 modules
var topheader = __webpack_require__("08da");

// CONCATENATED MODULE: ./node_modules/cache-loader/dist/cjs.js??ref--13-0!./node_modules/babel-loader/lib!./node_modules/cache-loader/dist/cjs.js??ref--1-0!./node_modules/vue-loader/lib??vue-loader-options!./src/components/chat/publicroom/index.vue?vue&type=script&lang=js




/* harmony default export */ var publicroomvue_type_script_lang_js = ({
  name: "chatpublicroom",
  props: {
    id: String
  },
  data: function () {
    return {
      ready: false,
      room: [],
      joining: false,
      joinError: false
    };
  },
  components: {
    topheader: topheader["a" /* default */]
  },
  computed: Object(vuex_esm["d" /* mapState */])({
    active: state => state.active,
    pocketnet: state => state.pocketnet,
    minimized: state => state.minimized,
    pocketteammessages: state => state.pocketteammessages
  }),
  methods: {
    joinRoom() {
      var _this = this;
      return Object(asyncToGenerator["a" /* default */])(function* () {
        if (!_this.room[0] || _this.joining) return;
        _this.joining = true;
        _this.joinError = false;
        try {
          var roomId = _this.room[0].room_id;
          yield _this.core.mtrx.client.joinRoom(roomId);
          _this.$router.push("/chat?id=" + roomId).catch(e => {});
        } catch (e) {
          console.error(e);
          _this.joinError = true;
        } finally {
          _this.joining = false;
        }
      })();
    }
  },
  mounted() {
    var _this2 = this;
    return Object(asyncToGenerator["a" /* default */])(function* () {
      yield _this2.core.mtrx.wait();
      var client = _this2.core.mtrx.client;
      var room = null;
      try {
        var response = yield client.publicRooms();
        var rooms = response.chunk || [];
        if (_this2.id && _this2.id[0] === "!") {
          room = rooms.find(i => i.room_id.toLowerCase() === _this2.id.toLowerCase());
        } else if (_this2.id) {
          room = rooms.find(i => i.name && i.name.toLowerCase() === _this2.id.toLowerCase().replace(/_/g, " "));
        }
      } catch (e) {
        console.error(e);
      }
      if (!room && _this2.id && _this2.id[0] === "!") {
        try {
          var summary = yield client.getRoomSummary(_this2.id);
          room = Object.assign({
            room_id: _this2.id
          }, summary);
        } catch (e) {
          console.error(e);
          room = {
            room_id: _this2.id,
            name: _this2.id,
            directoryFallback: true
          };
        }
      }
      _this2.room = room ? [room] : [];
      _this2.ready = true;
    })();
  }
});
// CONCATENATED MODULE: ./src/components/chat/publicroom/index.vue?vue&type=script&lang=js
 /* harmony default export */ var chat_publicroomvue_type_script_lang_js = (publicroomvue_type_script_lang_js); 
// EXTERNAL MODULE: ./node_modules/vue-loader/lib/runtime/componentNormalizer.js
var componentNormalizer = __webpack_require__("2877");

// CONCATENATED MODULE: ./src/components/chat/publicroom/index.vue



function injectStyles (context) {
  
  var style0 = __webpack_require__("ced7")
if (style0.__inject__) style0.__inject__(context)
var style1 = __webpack_require__("ccad")
if (style1.__inject__) style1.__inject__(context)

}

/* normalize component */

var component = Object(componentNormalizer["a" /* default */])(
  chat_publicroomvue_type_script_lang_js,
  render,
  staticRenderFns,
  false,
  injectStyles,
  "e6499a3c",
  null
  ,true
)

/* harmony default export */ var publicroom = __webpack_exports__["a"] = (component.exports);

/***/ }),

/***/ "8ca5":
/***/ (function(module, exports, __webpack_require__) {

// Imports
var ___CSS_LOADER_API_IMPORT___ = __webpack_require__("24fb");
exports = ___CSS_LOADER_API_IMPORT___(false);
// Module
exports.push([module.i, ".empty[data-v-e6499a3c]{padding:2em;text-align:center}.empty span[data-v-e6499a3c]{font-size:.9em}", ""]);
// Exports
module.exports = exports;


/***/ }),

/***/ "a9d3":
/***/ (function(module, exports, __webpack_require__) {

// style-loader: Adds some css to the DOM by adding a <style> tag

// load the styles
var content = __webpack_require__("c4b8");
if(content.__esModule) content = content.default;
if(typeof content === 'string') content = [[module.i, content, '']];
if(content.locals) module.exports = content.locals;
// add CSS to Shadow Root
var add = __webpack_require__("35d6").default
module.exports.__inject__ = function (shadowRoot) {
  add("6c33d770", content, shadowRoot)
};

/***/ }),

/***/ "baf9":
/***/ (function(module, exports, __webpack_require__) {

// style-loader: Adds some css to the DOM by adding a <style> tag

// load the styles
var content = __webpack_require__("8ca5");
if(content.__esModule) content = content.default;
if(typeof content === 'string') content = [[module.i, content, '']];
if(content.locals) module.exports = content.locals;
// add CSS to Shadow Root
var add = __webpack_require__("35d6").default
module.exports.__inject__ = function (shadowRoot) {
  add("18ad8c22", content, shadowRoot)
};

/***/ }),

/***/ "c4b8":
/***/ (function(module, exports, __webpack_require__) {

// Imports
var ___CSS_LOADER_API_IMPORT___ = __webpack_require__("24fb");
exports = ___CSS_LOADER_API_IMPORT___(false);
// Module
exports.push([module.i, ".empty[data-v-e6499a3c]{padding:2em;text-align:center}.empty span[data-v-e6499a3c]{font-size:.9em}.publicPreviewContent[data-v-e6499a3c]{max-width:420px;margin:20px auto;padding:28px 24px 24px;border-radius:18px;background:rgb(var(--background-total-theme));box-shadow:0 8px 28px rgba(var(--color-txt-ac),.12)}.publicPreviewContent .roomIcon[data-v-e6499a3c]{display:flex;align-items:center;justify-content:center;width:48px;height:48px;margin:0 auto 12px;border-radius:50%;background:rgba(var(--color-txt-ac),.1);color:rgb(var(--color-txt-ac));font-size:1.2em}.publicPreviewContent .name[data-v-e6499a3c]{padding:.5em 0;text-align:center}.publicPreviewContent .name span[data-v-e6499a3c]{font-weight:700;font-size:1.4em;overflow-wrap:anywhere}.publicPreviewContent .roomId[data-v-e6499a3c]{margin:0 auto .5em;text-align:center}.publicPreviewContent .roomId span[data-v-e6499a3c]{color:rgb(var(--color-txt-ac));font-size:.75em;overflow-wrap:anywhere}.publicPreviewContent .topic[data-v-e6499a3c]{text-align:center;padding:0 .5em;margin:8px 0}.publicPreviewContent .topic span[data-v-e6499a3c]{font-size:1em;width:100%;display:block;word-wrap:break-word}.publicPreviewContent .membersCount[data-v-e6499a3c]{display:flex;flex-direction:row;justify-content:center;align-items:center;text-align:center;gap:8px;margin-top:16px}.publicPreviewContent .membersCount span[data-v-e6499a3c]{display:block;font-size:.8em}.publicPreviewContent .membersCount i[data-v-e6499a3c]{font-size:1em;color:rgb(var(--color-txt-ac))}.publicPreviewContent .actions[data-v-e6499a3c]{display:flex;justify-content:center;align-items:center;margin:24px auto 8px}.publicPreviewContent .actions button[data-v-e6499a3c]{min-width:180px}.publicPreviewContent .fallback[data-v-e6499a3c]{border:1px solid rgba(var(--color-txt-ac),.16)}", ""]);
// Exports
module.exports = exports;


/***/ }),

/***/ "ccad":
/***/ (function(module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_1_id_e6499a3c_prod_lang_sass_scoped_true__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__("a9d3");
/* harmony import */ var _node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_1_id_e6499a3c_prod_lang_sass_scoped_true__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(_node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_1_id_e6499a3c_prod_lang_sass_scoped_true__WEBPACK_IMPORTED_MODULE_0__);
/* harmony reexport (unknown) */ for(var __WEBPACK_IMPORT_KEY__ in _node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_1_id_e6499a3c_prod_lang_sass_scoped_true__WEBPACK_IMPORTED_MODULE_0__) if(["default"].indexOf(__WEBPACK_IMPORT_KEY__) < 0) (function(key) { __webpack_require__.d(__webpack_exports__, key, function() { return _node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_1_id_e6499a3c_prod_lang_sass_scoped_true__WEBPACK_IMPORTED_MODULE_0__[key]; }) }(__WEBPACK_IMPORT_KEY__));


/***/ }),

/***/ "ced7":
/***/ (function(module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_0_id_e6499a3c_prod_scoped_true_lang_sass__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__("baf9");
/* harmony import */ var _node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_0_id_e6499a3c_prod_scoped_true_lang_sass__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(_node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_0_id_e6499a3c_prod_scoped_true_lang_sass__WEBPACK_IMPORTED_MODULE_0__);
/* harmony reexport (unknown) */ for(var __WEBPACK_IMPORT_KEY__ in _node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_0_id_e6499a3c_prod_scoped_true_lang_sass__WEBPACK_IMPORTED_MODULE_0__) if(["default"].indexOf(__WEBPACK_IMPORT_KEY__) < 0) (function(key) { __webpack_require__.d(__webpack_exports__, key, function() { return _node_modules_vue_style_loader_index_js_ref_10_oneOf_1_0_node_modules_css_loader_dist_cjs_js_ref_10_oneOf_1_1_node_modules_vue_loader_lib_loaders_stylePostLoader_js_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_2_node_modules_postcss_loader_src_index_js_ref_10_oneOf_1_3_node_modules_sass_loader_dist_cjs_js_ref_10_oneOf_1_4_node_modules_cache_loader_dist_cjs_js_ref_1_0_node_modules_vue_loader_lib_index_js_vue_loader_options_index_vue_vue_type_style_index_0_id_e6499a3c_prod_scoped_true_lang_sass__WEBPACK_IMPORTED_MODULE_0__[key]; }) }(__WEBPACK_IMPORT_KEY__));


/***/ })

}]);
//# sourceMappingURL=matrix-element.23.js.map