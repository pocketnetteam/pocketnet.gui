{
    "name": "<%-config.cordova.name%>",
    "displayName": "<%-config.cordova.displayName%>",
    "version": "1.0.0",
    "description": "A Revolutionary anti-censorship decentralized publishing and social platform. Based on the blockchain technology, it runs on a set of computers around the world, not controlled by any single entity. Self-policed by users with good reputation where nobody records your keystrokes, viewing habits or searches.",
    "main": "index.js",
    "scripts": {
        "android-add": "cordova platform add android@15.1.0",
        "ios-add": "cordova platform add ios@8.1.1",
        "ios-run": "cordova run ios --buildConfig build.json",
        "ios-build-debug": "cordova build ios --buildConfig build.json",
        "android-build": "cordova build android --prod --release --buildConfig build.json --verbose",
        "android-build-gfree": "cordova build android --prod --release --buildConfig buildgfree.json --verbose",
        "android-build-debug": "cordova build android --buildConfig build.json --verbose",
        "android-run": "cordova run android --prod --buildConfig build.json    --packageType=bundle",
        "test": "echo \"Error: no test specified\" && exit 1",
        "resourses": "cordova-res"
    },
    "keywords": [
        "ecosystem:cordova"
    ],
    "author": "Pocketnet Team",
    "license": "Apache-2.0",
    "dependencies": {
        "cordova-plugin-android-permissions": "1.1.5",
        "cordova-plugin-android-window-background": "1.0.2",
        "cordova-plugin-camera": "6.0.0",
        "cordova-plugin-fullscreen": "^1.3.0",
        "cordova-plugin-gallery-refresh": "1.0.61",
        "cordova-plugin-inappbrowser": "7.0.0",
        "cordova-plugin-network-information": "3.1.0",
        "cordova-plugin-screen-orientation": "^3.0.4",
        "cordova-plugin-vibration": "3.1.1",
        "cordova-support-android-plugin": "1.0.1",
        "es6-promise-plugin": "^4.2.2",
        "html-minifier": "^4.0.0",
        "mkpath": "^1.0.0",
        "node-version-compare": "^1.0.3",
        "xml2js": "^0.4.23",
        "plist": "^1.2.0",
        "rimraf" : "^2.4.0"
    },
    "devDependencies": {
        "@ahovakimyan/cordova-plugin-wkwebviewxhrfix": "^1.0.1",
        "@cordova/eslint-config": "^4.0.0",
        "cc.fovea.cordova.openwith": "file:cc.fovea.cordova.openwith",
        "cordova-android": "^15.1.0",
        "cordova-androidx-build": "^1.0.4",
        "cordova-ios": "^8.1.1",
        "cordova-plugin-actionsheet": "^2.3.3",
        "cordova-plugin-navigationbar-color": "file:cordova-plugin-navigationbar-color",
        "cordova-plugin-android-enumeratedevices": "file:cordova-plugin-android-enumeratedevices",
        "cordova-plugin-android-packagemanager": "file:cordova-plugin-android-packagemanager",
        "cordova-plugin-audioinput": "^1.0.2",
        "cordova-plugin-audiotoggle": "file:cordova-plugin-audiotoggle",
        "cordova-plugin-background-download": "0.0.2",
        "cordova-plugin-background-mode": "file:cordova-plugin-run-in-background",
        "cordova-plugin-badge": "file:cordova-plugin-badge",
        "cordova-plugin-buildinfo": "^4.0.0",
        "cordova-plugin-camera-preview": "^0.12.3",
        "cordova-plugin-contacts-x": "file:cordova-plugin-contacts-x",
        "cordova-plugin-device": "^3.0.0",
        "cordova-plugin-advanced-http": "3.3.1",
        "cordova-plugin-file": "^8.1.3",
        "cordova-plugin-file-transfer": "file:cordova-plugin-file-transfer",
        "cordova-plugin-insomnia": "file:cordova-plugin-insomnia",
        "cordova-plugin-ionic-keyboard": "file:cordova-plugin-ionic-keyboard",
        "cordova-plugin-media": "^7.0.0",
        "cordova-plugin-photo-library": "file:cordova-plugin-photo-library",
        "cordova-plugin-pip": "file:cordova-plugin-pip",
        "cordova-plugin-statusbar": "file:cordova-plugin-statusbar",
        "cordova-plugin-taptic-engine": "^2.2.0",
        "cordova-plugin-tor-runner": "github:Gedsh/cordova-plugin-tor-runner#4160b408dd8abdccd48f070bf5b09195ade5f9df",
        "cordova-plugin-webview-checker": "^1.0.1",
        "cordova-plugin-x-socialsharing": "^6.0.4",
        "cordova-plugin-file-opener2":"^4.0.0",
        "cordova-plugin-deeplinks": "file:cordova-plugin-deeplinks",
        "cordova-plugin-miniapp-sdk": "file:cordova-plugin-miniapp-sdk",

        <% if(!store) {%>
            "cordova-plugin-apkupdater": "~4.0.0",
        <% } %>
        
        "cordova-plugin-firebasex": "18.0.7",
        "np": "^5.0.3",
        "sync-cordova-xml": "^0.4.0"
    },
    "cordova": {
        "plugins": {
            "cordova-plugin-android-enumeratedevices": {},
            "cordova-plugin-device": {},
            "cordova-plugin-screen-orientation": {},
            "cordova-plugin-badge": {},
            "cordova-plugin-statusbar": {},
            "cordova-plugin-x-socialsharing": {
                "ANDROID_SUPPORT_V4_VERSION": "24.1.1+",
                "PHOTO_LIBRARY_ADD_USAGE_DESCRIPTION": "Allow the application to save photos and videos to your photo gallery.",
                "PHOTO_LIBRARY_USAGE_DESCRIPTION": "Allow the application access to the photo gallery to select photos for publication."
            },
            "cordova-plugin-buildinfo": {},
            "cordova-plugin-inappbrowser": {},
            "cordova-plugin-file": {
                "ANDROIDX_WEBKIT_VERSION": "1.4.0"
            },
            "cordova-plugin-contacts-x": {},
            "cordova-plugin-ionic-keyboard": {},
            "cordova-plugin-deeplinks": {},
            "cordova-plugin-file-opener2" : {},
            "cc.fovea.cordova.openwith": {
                "ANDROID_MIME_TYPE": "*",
                "IOS_UNIFORM_TYPE_IDENTIFIER": "public.item",
                "ANDROID_EXTRA_ACTIONS": " "

                <% if(config.cordova.iosUrlScheme) {%>,"IOS_URL_SCHEME": "<%-config.cordova.iosUrlScheme%>"<% } %>
                <% if(config.cordova.groupIdentifier) {%>,"IOS_GROUP_IDENTIFIER": "<%-config.cordova.groupIdentifier%>"<% } %>
                <% if(config.cordova.iosTeamId) {%>,"SHAREEXT_DEVELOPMENT_TEAM": "<%-config.cordova.iosTeamId%>"<% } %>
                
            },
            "cordova-plugin-insomnia": {},
            "cordova-plugin-taptic-engine": {},
            "cordova-plugin-background-download": {},
            "cordova-plugin-background-mode" : {},
            "cordova-plugin-camera": {
                "ANDROIDX_CORE_VERSION": "1.6.+",
                "PHOTO_LIBRARY_ADD_USAGE_DESCRIPTION": "Allow the application to save photos and videos to your photo gallery.",
                "PHOTO_LIBRARY_USAGE_DESCRIPTION": "Allow the application access to the photo gallery to select photos for publication.",
                "CAMERA_USAGE_DESCRIPTION": "Allow the application access to the camera to select photos for publication.",
                "PHOTOLIBRARY_USAGE_DESCRIPTION": "Allow the application access to the photo gallery to select photos for publication."
            },
            "cordova-plugin-photo-library": {
                "PHOTO_LIBRARY_USAGE_DESCRIPTION": "Allow the application access to the photo gallery to select photos for publication."
            },
            "cordova-plugin-network-information": {},
            "cordova-plugin-vibration": {},
            "cordova-plugin-advanced-http": {},
            "cordova-plugin-file-transfer": {},
            "cordova-plugin-actionsheet": {},
            "cordova-plugin-media": {
                "KEEP_AVAUDIOSESSION_ALWAYS_ACTIVE": "NO"
            },
            "cordova-plugin-camera-preview": {},
            "cordova-plugin-webview-checker": {},
            "cordova-plugin-pip": {},
            "cordova-plugin-miniapp-sdk": {},
            "cordova-plugin-android-packagemanager": {},
            "cordova-plugin-android-permissions": {},
            "cordova-plugin-navigationbar-color": {},
            "cordova-plugin-gallery-refresh": {
                "CAMERA_USAGE_DESCRIPTION": "Allow the application access to the camera to select photos for publication.",
                "PHOTOLIBRARY_USAGE_DESCRIPTION": "Allow the application access to the photo gallery to select photos for publication."
            },
        
        <% if(!store) {%>
            "cordova-plugin-apkupdater": {},
        <% } %>
            

        <% if(!gfree) {%>
			"cordova-plugin-firebasex": {
				"FIREBASE_ANALYTICS_COLLECTION_ENABLED": "false",
				"FIREBASE_PERFORMANCE_COLLECTION_ENABLED": "false",
				"FIREBASE_CRASHLYTICS_COLLECTION_ENABLED": "true",
				"FIREBASE_FCM_AUTOINIT_ENABLED": "true",
				"IOS_USE_PRECOMPILED_FIRESTORE_POD": "false",
				"ANDROID_ICON_ACCENT": "#FF00FFFF",
				"ANDROID_FIREBASE_PERFORMANCE_MONITORING": "false"
			},
        <% } else { %> 
        
            "cordova-plugin-firebasex": {
				"FIREBASE_ANALYTICS_COLLECTION_ENABLED": "false",
				"FIREBASE_PERFORMANCE_COLLECTION_ENABLED": "false",
				"FIREBASE_CRASHLYTICS_COLLECTION_ENABLED": "false",
				"FIREBASE_FCM_AUTOINIT_ENABLED": "true",
				"IOS_USE_PRECOMPILED_FIRESTORE_POD": "false",
				"ANDROID_ICON_ACCENT": "#FF00FFFF",
				"ANDROID_FIREBASE_PERFORMANCE_MONITORING": "false"
			},
        <% } %>

            "cordova-plugin-audiotoggle": {},
            "@ahovakimyan/cordova-plugin-wkwebviewxhrfix": {},
            "cordova-plugin-tor-runner": {
                "ANDROID_DAGGER_VERSION": "2.55",
                "KOTLINX_COROUTINES_VERSION": "1.9.0",
                "LIFECYCLE_PROCESS_VERSION": "2.9.1",
                "ANDROID_SHELL_VERSION": "1.0.1",
                "OK_HTTP_VERSION": "4.12.0",
                "ANDROID_PREFERENCES_VERSION": "1.2.1"
            }

            
        },
        "platforms": [
            "ios",
            "android"
        ]
    }
}