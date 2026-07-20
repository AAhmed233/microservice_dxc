package com.dxc.banking.accounts;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMqConfig {

    @Bean
    public TopicExchange paymentsExchange(@Value("${payments.exchange}") String exchangeName) {
        return new TopicExchange(exchangeName);
    }

    @Bean
    public Queue paymentEventsQueue(@Value("${payments.queue}") String queueName) {
        return new Queue(queueName, true);
    }

    @Bean
    public Binding paymentCreatedBinding(Queue paymentEventsQueue, TopicExchange paymentsExchange,
                                          @Value("${payments.routing-key.created}") String routingKey) {
        return BindingBuilder.bind(paymentEventsQueue).to(paymentsExchange).with(routingKey);
    }

    @Bean
    public Jackson2JsonMessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}
