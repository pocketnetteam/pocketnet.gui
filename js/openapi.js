



retry(function(){
	return typeof app != 'undefined'
}, function(){



	app = new Application({


		listofproxies : [
			
			{
				host : '1.pocketnet.app',
				port : 8899,
				wss : 8099
			},
	
			{
				host : '2.pocketnet.app',
				port : 8899,
				wss : 8099
			},
	
			{
				host : '3.pocketnet.app',
				port : 8899,
				wss : 8099
			},
	
		],
		
	});

	app.preapi()

	retry(function(){
		return (window.pocketnetVendorLoaded && window.pocketnetJoinLoaded ) || window.design
	}, function(){

		app.deviceReadyInit({
			clbk : function(){

				var p = parameters()

				var el = $('#content')

				var action = p.action || ''
				var id = p.id || ''
				var ids = p.ids || ''

				var embeddingSettigns = {}
				
				try{
					embeddingSettigns = JSON.parse(hexDecode(p.embeddingSettigns || "7B7D"))
				}catch(e){}

				if(embeddingSettigns.black){
					$('html').attr('theme', 'black')
				}
				else{
					$('html').attr('theme', 'white')
				}

				if (embeddingSettigns.ref){
					app.ref = embeddingSettigns.ref

					$('.openapipromolink').each(function(){
						var h = $(this).attr('href')

						h += '?ref=' + app.ref 

						$(this).attr('href', h)
					})
				}

				
				embeddingSettigns.openapi = true

				var resolveIds = function(idValue, idsValue){
					var raw = ''

					if (idsValue) {
						raw = idsValue
					}
					else if (idValue && String(idValue).indexOf(',') > -1) {
						raw = idValue
					}
					else if (idValue) {
						return idValue
					}
					else {
						return null
					}

					var parts = String(raw).split(',')
					var out = []

					for (var i = 0; i < parts.length; i++) {
						var v = String(parts[i] || '').replace(/^\s+|\s+$/g, '')
						if (v) out.push(v)
					}

					if (!out.length) return null
					if (out.length === 1) return out[0]
					return out
				}

				var resolved = resolveIds(id, ids)
				
				if (app.platform.papi[action] && resolved){
					app.platform.papi[action](resolved, el, null, embeddingSettigns)
				}
			}
		});
	})

})
