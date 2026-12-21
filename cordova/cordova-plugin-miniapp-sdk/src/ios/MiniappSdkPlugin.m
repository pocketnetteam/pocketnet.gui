#import "MiniappSdkPlugin.h"
#import <WebKit/WebKit.h>

@implementation MiniappSdkPlugin

- (void)pluginInitialize {
    WKWebView *wk = [self wkWebView];
    if (!wk) return;

    NSString *sdk = [self loadSdkSource];
    if (!sdk.length) return;

    NSString *wrapped = [NSString stringWithFormat:
        @"(function(){if(window===window.top||window.BastyonSdk)return;\n%@\n})();",
        sdk];

    WKUserScript *script = [[WKUserScript alloc] initWithSource:wrapped
                                                 injectionTime:WKUserScriptInjectionTimeAtDocumentStart
                                              forMainFrameOnly:NO];
    [wk.configuration.userContentController addUserScript:script];

    NSString *rules = @"["
        "{\"trigger\":{\"url-filter\":\"bastyon\\\\.com/js/lib/apps/sdk\\\\.js\"},\"action\":{\"type\":\"block\"}},"
        "{\"trigger\":{\"url-filter\":\"pocketnet\\\\.app/js/lib/apps/sdk\\\\.js\"},\"action\":{\"type\":\"block\"}}"
        "]";

    [WKContentRuleListStore.defaultStore compileContentRuleListForIdentifier:@"MiniappSdkBlock"
                                                      encodedContentRuleList:rules
                                                           completionHandler:^(WKContentRuleList *list, NSError *error) {
        if (list) {
            [wk.configuration.userContentController addContentRuleList:list];
        }
    }];
}

- (WKWebView *)wkWebView {
    if ([self.webView isKindOfClass:[WKWebView class]]) {
        return (WKWebView *)self.webView;
    }
    return nil;
}

- (NSString *)loadSdkSource {
    NSString *path = [[NSBundle mainBundle] pathForResource:@"sdk"
                                                     ofType:@"js"
                                                inDirectory:@"www/js/lib/apps"];
    if (!path) {
        NSString *www = [[NSBundle mainBundle] pathForResource:@"www" ofType:nil];
        path = [www stringByAppendingPathComponent:@"js/lib/apps/sdk.js"];
    }
    if (!path) return nil;
    return [NSString stringWithContentsOfFile:path encoding:NSUTF8StringEncoding error:nil];
}

@end
