var pkqrcode = (function(){

	var self = new nModule();

	var essenses = {};

	var Essense = function(p){

		var el, ed = {}, qrCode = null, payload = '', destroyed = false;

		var actions = {
			clear : function(){
				payload = '';

				if (ed)
					ed.payload = '';

				if (qrCode){
					try{
						qrCode.value = '';
					}
					catch(e){}

					qrCode = null;
				}

				if (el && el.c){
					var canvas = el.c.find('.qrcode')[0];

					if (canvas){
						canvas.width = 0;
						canvas.height = 0;
					}
				}
			},

			close : function(){
				if (destroyed)
					return;

				destroyed = true;
				actions.clear();
				self.closeContainer();
			},

			render : function(){
				try{
					if (!payload || typeof QRious == 'undefined')
						throw new Error('QR unavailable');

					qrCode = new QRious({
						element : el.c.find('.qrcode')[0],
						value : payload,
						size : 256,
						level : 'M'
					});

					payload = '';
				}
				catch(e){
					actions.clear();
					el.c.find('.error').removeClass('hidden');
				}
			}
		};

		var events = {
			background : function(){
				if (document.hidden)
					actions.close();
			},

			pause : function(){
				actions.close();
			}
		};

		var initEvents = function(){
			el.c.find('.close').on('click', actions.close);

			document.addEventListener('visibilitychange', events.background);
			document.addEventListener('pause', events.pause);
			window.addEventListener('pagehide', actions.close);
		};

		return {
			primary : deep(p, 'history'),

			getdata : function(clbk, p){
				ed = p.settings.essenseData || {};
				payload = ed.payload || '';
				ed.payload = '';

				clbk({});
			},

			destroy : function(){
				destroyed = true;
				document.removeEventListener('visibilitychange', events.background);
				document.removeEventListener('pause', events.pause);
				window.removeEventListener('pagehide', actions.close);
				actions.clear();
				el = {};
				ed = {};
			},

			init : function(p){
				el = {};
				el.c = p.el.find('#' + self.map.id);

				if (document.hidden){
					actions.close();
					p.clbk(null, p);
					return;
				}

				initEvents();
				actions.render();
				p.clbk(null, p);
			},

			wnd : {
				class : 'withoutButtons normalizedmobile pkqrcodewnd'
			}
		};
	};

	self.run = function(p){
		var essense = self.addEssense(essenses, Essense, p);
		self.init(essense, p);
	};

	self.stop = function(){
		_.each(essenses, function(essense){
			window.rifticker.add(function(){
				essense.destroy();
			});
		});
	};

	return self;
})();

if(typeof module != "undefined")
{
	module.exports = pkqrcode;
}
else{
	app.modules.pkqrcode = {};
	app.modules.pkqrcode.module = pkqrcode;
}
