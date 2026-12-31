var addaccount = (function(){

	var self = new nModule();

	var essenses = {};

	//var essense = null;

	var Essense = function(p){

		var primary = deep(p, 'history');

		var id = 'secondary';

		if (primary) id = 'primary';
		if (p.inWnd) id = 'window';

		//////////////////////////////

		var el,
			essenseData,
			phrase,
			busy = false;

		var clearPhrase = function(){
			phrase = null
			el.phrase.empty()
			el.saved.prop('checked', false)
			el.confirm.prop('disabled', true)
		}

		var submit = function(key, created){
			if (busy || !el.c || !essenseData.success) return

			busy = true
			el.c.attr('aria-busy', 'true').find('button, input').prop('disabled', true)

			essenseData.success(key, created, function(error){
				if (!el.c) return false

				if (error){
					busy = false
					el.c.removeAttr('aria-busy').find('button, input').prop('disabled', false)
					el.confirm.prop('disabled', !el.saved.prop('checked'))
					sitemessage(self.app.localization.e(error))
					return false
				}

				clearPhrase()
				self.closeContainer()
				return true
			})
		}

		var events = {
			add : function(){
				if (!phrase && el.login) submit(trim(el.login.val()), false)
			},

			create : function(){
				if (busy || phrase) return

				try {
					phrase = bitcoin.bip39.generateMnemonic()
				} catch (e) {
					return sitemessage(self.app.localization.e('errorreload'))
				}

				el.login.val('')
				setKeyVisible(false)
				_.each(phrase.split(' '), function(word){
					$('<li>').text(word).appendTo(el.phrase)
				})
				el.options.hide()
				el.backup.show()
				el.backup.find('h2').focus()
			},

			cancel : function(){
				if (busy) return

				clearPhrase()
				el.backup.hide()
				el.options.show()
				el.create.focus()
			}
		}

		var setKeyVisible = function(visible){
			el.login.attr('type', visible ? 'text' : 'password')
			el.c.find('.showPassword')
				.attr('aria-label', self.app.localization.e(visible ? 'hide' : 'showhiddenComment'))
				.find('i').toggleClass('fa-eye', !visible).toggleClass('fa-eye-slash', visible)
		}

		var initEvents = function(p){
			el.enter.on('click', events.add)
			el.create.on('click', events.create)
			el.backup.find('.cancel').on('click', events.cancel)
			el.backup.find('.copyPhrase').on('click', function(){
				if (!phrase || busy) return
				var copied = copycleartext(phrase)
				sitemessage(self.app.localization.e(copied ? 'successcopied' : 'accountCopyFailed'))
			})
			el.saved.on('change', function(){
				el.confirm.prop('disabled', !this.checked || busy)
			})
			el.confirm.on('click', function(){
				if (phrase && el.saved.prop('checked')) submit(phrase, true)
			})

			el.c.find('.showPassword').on('click', function(){
				setKeyVisible(el.login.attr('type') === 'password')
				el.login.focus()
			})

			initUpload({
				el : el.c.find('.uploadFile'),

				notexif : true,
	
				ext : ['txt', 'png', 'jpeg', 'jpg'],

				dropZone : el.c,

				app : self.app,

				action : function(file, clbk){

					if (!el.c || busy || phrase) return

					if(file.ext == 'png' || file.ext == 'jpeg' || file.ext == 'jpg'){
						

						grayscaleImage(file.base64, function(image){

							bfqrscanner.q.callback = function(data){

								if (!el.c || busy || phrase) return

								if(data == 'error decoding QR Code'){
									sitemessage(self.app.localization.e('filedamaged'))
								}
								else
								{
									el.login.val(trim(data))

									events.add();
								}
							}

							bfqrscanner.q.decode(image)
							
						})
					
						
					}
					else
					{

						var b = file.base64.split(",")[1]

						var data = b64_to_utf8(b)

						var ds = data.split("/")

						if (ds[1]) {

							el.login.val(trim(ds[1]))

							events.add();
							
						}
						else
						{
							sitemessage(self.app.localization.e('filedamaged'))
						}
					}
					
				}
			})

			el.c.find('.uploadFile input').attr('aria-label', self.app.localization.e('loadqrcode'))
		}

		return {

			primary : primary,

			id : id,

			getdata : function(clbk, p){

				var data = {
				};

				clbk(data);

			},

			destroy : function(){
				if (el.phrase) clearPhrase()
				el = {};
			},
			
			init : function(p){

				el = {};
				el.c = p.el.find('#' + self.map.id)

				el.login = el.c.find(".loginValue");
				el.enter = el.c.find('.enter');

				essenseData = p.essenseData || {};
				el.options = el.c.find('.accountOptions')
				el.create = el.c.find('.createAccount')
				el.backup = el.c.find('.accountBackup').hide()
				el.phrase = el.backup.find('.phrase')
				el.saved = el.backup.find('.saved')
				el.confirm = el.backup.find('.confirmAccount')

				initEvents(p);

				p.clbk(null, p);

			},

			tooltip : {
				options : {
					position : 'left',
					functionPosition: function(instance, helper, position){
				        position.coord.top = 10;
				        position.coord.left += 10;

				        return position;
				    }
				},
				event : 'mouseenter'
				
			},

			wnd : {
				noButtons : true,
				class : 'addaccountwnd normalizedmobile withoutButtons'
			}
		}
	};

	self.run = function(p){

		var essense = self.addEssense(essenses, Essense, p);

		self.init(essense, p);

	};

	self.stop = function(){

		_.each(essenses, function(essense){

			window.rifticker.add(() => {
				essense.destroy();
			})

		})

	}

	return self;
})();


if(typeof module != "undefined")
{
	module.exports = addaccount;
}
else{

	app.modules.addaccount = {};
	app.modules.addaccount.module = addaccount;

}